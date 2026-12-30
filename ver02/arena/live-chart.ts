// Preview-specific lifecycle. The renderer is based on src/fast/live-chart.ts
// at a94388f. The published home and other previews still use their own feeds.
import { appendKeyframe, recordMotion, stableDetailTicks, blend, controls, detailRange, visiblePoints, ema, paddedRange, viewport, type Point, type TickGrid } from "../windowPoints";

export type LiveView = "round" | "detail";
export type Quote = { start: number; target: number; targetOpen: string; price: number };
type Elements = { host: HTMLDivElement; badge: HTMLSpanElement; point: HTMLSpanElement; targetLabel: HTMLSpanElement; priceAxis: HTMLDivElement; timeAxis: HTMLDivElement };
type Candle = [number, string, string, string, string];
const fineTickFormat = new Intl.NumberFormat("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const tickFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

// Read freshness at the instant of confirmation, including the interval
// between watchdog checks. A synced round clock alone cannot validate a trade.
let currentTrade: (() => number | undefined) | undefined;
export const liveStart = () => currentTrade?.();

export function startLiveChart(start: number, el: Elements, quote: (q: Quote) => void, status: (s: string) => void, mode: { current: LiveView } = { current: "round" }, exchangeNow: () => number = Date.now) {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:none";
  el.host.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) { canvas.remove(); status("Chart unavailable"); return () => {}; }
  const abort = new AbortController();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const priceTicks = Array.from(el.priceAxis.querySelectorAll("span"));
  const timeTicks = Array.from(el.timeAxis.querySelectorAll("span"));
  const axis = el.host.parentElement?.querySelector<HTMLElement>(".axis-frame");
  let width = 0, height = 0, dpr = 1, tipX = 0;
  function resize() {
    const box = el.host.getBoundingClientRect();
    width = box.width; height = box.height; dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    // The right border is inside the axis box. Share its center with the line and marker.
    const rule = axis ? parseFloat(getComputedStyle(axis).borderRightWidth) : 0;
    tipX = Math.max(0, width - rule / 2);
    el.point.style.left = tipX + "px";
    el.badge.style.left = `calc(${tipX}px + .5rem)`;
    if (axis) axis.style.width = width + "px";
  }
  const observer = new ResizeObserver(resize); observer.observe(el.host); resize();
  let points: Point[] = [], raw = NaN, smoothed = NaN, tip = NaN, target = NaN;
  let targetOpen: string | undefined;
  let low = Infinity, high = -Infinity, minY = NaN, maxY = NaN;
  let lastTrade = 0, clock = start, clockAt = performance.now(), visibleEnd = start;
  let frame = 0, retry = 0, lastFrame = 0, lastPublish = 0, published = NaN;
  let measurementStart = 0, measuredFrames = 0;
  let previousSample: Point | undefined, direction = 0, firstPaint = true;
  let paintedMode: LiveView | undefined;
  const outgoing = Array.from(el.host.querySelectorAll<HTMLCanvasElement>("canvas[data-outgoing]"));
  let transitionTimer = 0;
  // Freeze control points in price/time coordinates once both endpoints are committed.
  // Keep the committed path in round-relative coordinates. Browser-native
  // transforms reproject it as the viewport moves. Only the live tail changes.
  let fixed = new Path2D(), committed = 0;
  const accountCoversChart = () => document.body.hasAttribute("data-panel") && !document.body.hasAttribute("data-peek");
  let intersecting = true, visible = !accountCoversChart(), covered = false;
  const timeLabels:number[] = [];
  let previousScale = '';
  let wakeTimer = 0;
  function wake(){
    if (abort.signal.aborted) return;
    cancelAnimationFrame(frame); clearTimeout(wakeTimer);
    frame = requestAnimationFrame(paint);
  }
  function syncDrawing(){
    visible=intersecting && !accountCoversChart();
    canvas.dataset.inView=String(visible);
    el.point.dataset.paused=String(!visible || covered);
    if(!visible){canvas.dataset.renderFps='0';lastFrame=measurementStart=measuredFrames=0;}
    wake();
  }
  const visibility = new IntersectionObserver(([entry])=>{
    intersecting=entry.isIntersecting;
    syncDrawing();
  });
  visibility.observe(el.host);
  const panel = new MutationObserver(syncDrawing);
  panel.observe(document.body,{attributes:true,attributeFilter:["data-panel","data-peek"]});
  const layers=new MutationObserver(()=>{
    const next=!!document.querySelector('dialog[open],.dialog-backdrop');
    if(next!==covered){covered=next;el.point.dataset.paused=String(!visible || covered);wake();}
  });
  layers.observe(document.querySelector('.shell')!,{childList:true});
  document.querySelectorAll('dialog').forEach(el=>layers.observe(el,{attributes:true,attributeFilter:['open']}));
  // Reserve input frames on devices which are already dropping frames.
  let interactionUntil=0, underLoadUntil=0;
  const interact=()=>{interactionUntil=performance.now()+150;};
  for(const name of ['pointerdown','scroll','input'])
    window.addEventListener(name,interact,{signal:abort.signal,passive:true,capture:true});

  let socket: WebSocket | undefined;
  let bootstrap: AbortController | undefined;
  let failures = 0;
  const staleMs = 5000, deadlineMs = 6500;
  let hiddenAt = 0, historyTimer = 0;
  let buffered: {time: number; value: number} | undefined;
  let tickGrid: TickGrid | undefined;
  let tickGridUpdated = -Infinity;
  let receivedAt = 0, messageCount = 0, priceChanges = 0, feedState = "";
  let livePublished = false;
  const reportStatus = (value: string) => {
    if (feedState === value) return;
    feedState = value; canvas.dataset.feedState = value;
    // Only reveal a live chart after a frame and matching quote are ready.
    if (value !== "Live") { livePublished = false; status(value); }
  };
  // A stream and its concurrent history request belong to one round and attempt.
  function releaseFeed() {
    window.clearTimeout(retry); retry = 0;
    window.clearTimeout(historyTimer);
    buffered = undefined;
    bootstrap?.abort();
    bootstrap = undefined;
    if (socket) {
      socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null;
      socket.close();
      socket = undefined;
    }
  }
  const offline = () => {
    if (abort.signal.aborted) return;
    failures = 0;
    releaseFeed();
    reportStatus("Reconnecting");
  };
  let suspended = document.hidden;
  const trade = () => !suspended && !document.hidden && feedState === "Live" &&
    socket?.readyState === WebSocket.OPEN && performance.now()-receivedAt < staleMs &&
    lastTrade >= exchangeNow()-staleMs ? start * 1000 : undefined;
  currentTrade = trade;
  const suspend = () => {
    if (!suspended) hiddenAt = Date.now();
    suspended = true;
  };
  const resume = () => {
    if (abort.signal.aborted) return;
    if (document.hidden) return suspend();
    // A cached Live frame is not proof of connectivity after waking up.
    if (suspended && feedState === "Live") reportStatus("Waiting");
    // Some mobile monotonic clocks pause during device sleep.
    const slept = suspended && Date.now() - hiddenAt >= staleMs;
    suspended = false;
    if (!navigator.onLine) return offline();
    if (!slept && socket && socket.readyState <= WebSocket.OPEN && performance.now() - receivedAt < staleMs) return;
    failures = 0;
    releaseFeed();
    void connect();
  };
  window.addEventListener("offline", offline, {signal:abort.signal});
  window.addEventListener("online", resume, {signal:abort.signal});
  window.addEventListener("pageshow", resume, {signal:abort.signal});
  window.addEventListener("pagehide", suspend, {signal:abort.signal});
  window.addEventListener("focus", resume, {signal:abort.signal});
  document.addEventListener("resume", resume, {signal:abort.signal});
  const watchdog = window.setInterval(() => {
    if (abort.signal.aborted) return;
    // A mobile browser may miss both network events while suspended. Use
    // the existing timer to recover an idle feed without bypassing backoff.
    if (document.hidden) return;
    if (suspended) return resume();
    if (!navigator.onLine) {
      if (socket || bootstrap || retry) offline();
      return;
    }
    if (!socket && !bootstrap && !retry) void connect();
    canvas.dataset.streamMessages = String(messageCount);
    canvas.dataset.priceChanges = String(priceChanges);
    canvas.dataset.lastTradeTime = String(lastTrade);
    if (socket) {
      const age = performance.now() - receivedAt;
      canvas.dataset.messageAgeMs = age.toFixed(0);
      // Include handshakes that never open and sockets that never emit close.
      if (age >= deadlineMs || socket.readyState > WebSocket.OPEN) reconnect();
      else if (age >= staleMs && feedState === "Live") reportStatus("Waiting");
    }
  }, 1000);
  let localTime = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  function refreshTimezone() {
    resume();
    localTime = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    timeLabels.length=0; wake();
    lastFrame = 0; measurementStart = 0; measuredFrames = 0;
  }
  document.addEventListener("visibilitychange", refreshTimezone);
  const y = (value: number) => (maxY - value) / (maxY - minY) * height;

  function paint(timestamp: number) {
    if (abort.signal.aborted) return;
    if (document.hidden || !visible) return;
    const renderStarted = performance.now();
    const dt = lastFrame ? timestamp - lastFrame : 1000 / 60;
    if(dt>24 && dt<100 && !covered) underLoadUntil=timestamp+700;
    if(timestamp<interactionUntil && timestamp<underLoadUntil && dt<32 && paintedMode===mode.current){
      frame=requestAnimationFrame(paint);return;
    }
    lastFrame = timestamp;
    if (!document.hidden && Number.isFinite(raw) && width && height) {
      if (!measurementStart) measurementStart = timestamp;
      measuredFrames++;
      if (timestamp - measurementStart >= 1000) {
        canvas.dataset.renderFps = (measuredFrames * 1000 / (timestamp - measurementStart)).toFixed(1);
        canvas.dataset.windowSeconds = mode.current === "round" ? "900" : "10";
        canvas.dataset.chartView = mode.current;
        measurementStart = timestamp; measuredFrames = 0;
      }
      if (dpr !== Math.min(window.devicePixelRatio || 1, 3)) resize();
      // Freeze the last confirmed curve during REST/bootstrap or a stale/disconnected stream.
      const live = feedState === "Live";
      if (live) {
        tip += (smoothed - tip) * (reduced.matches ? 1 : blend(0.08, dt));
        visibleEnd = Math.max(visibleEnd, Math.min(start + 900, clock + (timestamp - clockAt) / 1000));
      }

      const view = viewport(start, visibleEnd, mode.current);
      const detailPoints = mode.current === 'round' ? undefined : visiblePoints(points, view.begin, view.end);
      const desired = mode.current === "detail" ? detailRange(detailPoints!, view.begin, tip, tip, view.end) : paddedRange(low, high);
      const scaleBlend = live ? (reduced.matches ? 1 : blend(0.1, dt)) : paintedMode !== mode.current ? 1 : 0;
      minY += (desired.min - minY) * scaleBlend;
      maxY += (desired.max - maxY) * scaleBlend;
      paintedMode = mode.current;

      if (live) {
        const sample = { time: view.end, value: tip };
        direction = recordMotion(points, previousSample, sample, direction);
        previousSample = sample;
      }
      const series=detailPoints ?? points;
      const scaleX=tipX/(view.end-view.begin),scaleY=height/(maxY-minY);
      const x=(t:number)=>(t-view.begin)*scaleX;
      ctx!.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
      ctx!.clearRect(0,0,width,height);
      let count=series.length;
      while(count && series[count-1].time>=view.end)count--;
      if (count) {
        const path=new Path2D();
        // Keep the last tangent mutable until the next sample arrives.
        if(!detailPoints) {
          if(!committed){fixed=new Path2D();fixed.moveTo(series[0].time-start,series[0].value-target);}
          while(committed<count-2) {
            const i=committed++;
            const left=Math.max(0,i-1);
            const c=controls(series.slice(left,i+3).map(p=>({x:p.time,y:p.value})),i-left);
            fixed.bezierCurveTo(c.c1x-start,c.c1y-target,c.c2x-start,c.c2y-target,series[i+1].time-start,series[i+1].value-target);
          }
          path.addPath(fixed,new DOMMatrix([scaleX,0,0,-scaleY,x(start),y(target)]));
        }
        const first=detailPoints?0:committed;
        const origin=Math.max(0,first-1);
        const tail=series.slice(origin,count).map(p=>({x:p.time,y:p.value}));
        tail.push({x:view.end,y:tip});
        if(!first)path.moveTo(x(tail[0].x),y(tail[0].y));
        for(let i=first-origin;i<tail.length-1;i++){
          const c=controls(tail,i);
          path.bezierCurveTo(x(c.c1x),y(c.c1y),x(c.c2x),y(c.c2y),x(tail[i+1].x),y(tail[i+1].y));
        }
        const targetY = y(target), split = Math.max(0, Math.min(height, targetY));
        const area = new Path2D(path);
        // Straight segments close only the fill boundary; historical prices are cubic curves.
        area.lineTo(tipX, targetY); area.lineTo(x(series[0].time), targetY); area.closePath();
        const regions = [
          { top: 0, bottom: split, color: "#00c52e", from: "#00c52e40", to: "#00c52e03" },
          { top: split, bottom: height, color: "#ee5264", from: "#ee526406", to: "#ee526438" },
        ];
        for (const region of regions) {
          if (region.bottom <= region.top) continue;
          ctx!.save(); ctx!.beginPath(); ctx!.rect(0, region.top, width, region.bottom - region.top); ctx!.clip();
          const gradient = ctx!.createLinearGradient(0, region.top, 0, region.bottom);
          gradient.addColorStop(0, region.from); gradient.addColorStop(1, region.to);
          ctx!.fillStyle = gradient; ctx!.fill(area);
          ctx!.strokeStyle = region.color; ctx!.lineWidth = mode.current === "detail" ? 2 : 1.5; ctx!.lineJoin = "round"; ctx!.lineCap = "round"; ctx!.stroke(path);
          ctx!.restore();
        }
      }
      if (firstPaint) {
        firstPaint = false;
        canvas.dataset.roundStart = String(start);
        canvas.dataset.roundStartUtc = new Date(start * 1000).toISOString();
        canvas.dataset.roundOpen = targetOpen!;
        canvas.dataset.roundSource = "Binance Spot BTCUSDT 15m Open";
        for (const old of outgoing) {
          if (reduced.matches) old.remove();
          else old.classList.add("round-chart-exit");
        }
        transitionTimer = window.setTimeout(() => outgoing.forEach(old => old.remove()), 400);
      }

      const targetY = y(target), tipY = y(tip), color = !live ? "#929ba4" : tip >= target ? "#00c52e" : "#ee5264";
      if (targetY >= 0 && targetY <= height) {
        ctx!.beginPath(); ctx!.setLineDash([4, 3]); ctx!.lineWidth = 1; ctx!.strokeStyle = "#969da3";
        ctx!.moveTo(0, targetY); ctx!.lineTo(width, targetY); ctx!.stroke(); ctx!.setLineDash([]);
        el.targetLabel.style.top = "0"; el.targetLabel.style.translate = "0 "+targetY.toFixed(2)+"px"; el.targetLabel.style.visibility = "visible";
      } else el.targetLabel.style.visibility = "hidden";
      el.point.style.color = color;
      for (const element of [el.point, el.badge]) {
        element.style.top = "0"; element.style.translate = "0 "+tipY.toFixed(2)+"px"; element.style.backgroundColor = element === el.badge ? (!live ? "#606e7f" : tip >= target ? "#008329" : "#c5344c") : color; element.style.visibility = "visible";
      }
      if (mode.current === "detail" && (timestamp - tickGridUpdated >= 500 || !tickGrid)) {
        tickGrid = stableDetailTicks(minY, maxY, tickGrid);
        tickGridUpdated = timestamp;
      }
      const scaleKey=[minY.toFixed(5),maxY.toFixed(5),height,mode.current,tickGridUpdated].join('|');
      priceTicks.forEach((element, i) => {
        const detail = mode.current === "detail";
        const value = detail && tickGrid ? tickGrid.values[i] : maxY - (maxY - minY) * (0.15 + i * 0.7 / 3);
        const top = y(value);
        const hide = Math.abs(top - tipY) < height * 27 / 274 || (detail && (top < height * 0.1 || top > height * 0.9));
        if(element.hidden!==hide)element.hidden=hide;
        if(scaleKey===previousScale)return;
        const format = detail ? tickFormat : maxY - minY < 0.1 ? fineTickFormat : tickFormat;
        const text = format.format(value);
        if (element.textContent !== text) element.textContent = text;
        element.style.top = top + "px";
      });
      previousScale=scaleKey;
      timeTicks.forEach((element, i) => {
        const stamp=Math.floor(view.begin+(view.end-view.begin)*i/2);
        if(timeLabels[i]===stamp)return;
        timeLabels[i]=stamp;
        const text = localTime.format(stamp*1000);
        if (element.textContent !== text) element.textContent = text;
        element.hidden = false;
      });
      // The initial quote must accompany the first completed paint, even in the first 150ms of navigation.
      const revealLive = live && !livePublished;
      if (!Number.isFinite(published) || revealLive || (raw !== published && timestamp - lastPublish >= 150)) {
        quote({ start, target, targetOpen: targetOpen!, price: raw }); published = raw; lastPublish = timestamp;
      }
      if (revealLive) { livePublished = true; status("Live"); }
    }
    if (measurementStart===timestamp) {
      canvas.dataset.visibleEnd=String(visibleEnd);
      canvas.dataset.renderMs=(performance.now()-renderStarted).toFixed(2);
      canvas.dataset.rangeMin=minY.toFixed(4); canvas.dataset.rangeMax=maxY.toFixed(4);
    }
    if(covered || feedState!=="Live") wakeTimer=window.setTimeout(wake,covered?125:250);
    else frame=requestAnimationFrame(paint);
  }
  frame = requestAnimationFrame(paint);

  function reconnect() {
    if (abort.signal.aborted) return;
    releaseFeed();
    reportStatus("Reconnecting");
    if (document.hidden || !navigator.onLine) return;
    const delay = Math.min(8000, 500 * 2 ** Math.min(failures++, 4));
    retry = window.setTimeout(() => { retry = 0; connect(); }, delay);
  }

  function accept(time: number, value: number) {
    if (time < lastTrade || time < exchangeNow() - staleMs) return;
    // Never use a trade as the opening price. Hold only the newest trade
    // while this round is still being verified, and recheck it on release.
    if (targetOpen === undefined) {
      if (!buffered || time >= buffered.time) buffered = {time, value};
      return;
    }
    receivedAt = performance.now(); failures = 0; messageCount++;
    if (value !== raw) priceChanges++;
    lastTrade = time; raw = value; smoothed = ema(smoothed, raw);
    const wasLive = feedState === "Live";
    reportStatus("Live");
    low = Math.min(low, raw); high = Math.max(high, raw);
    // Never extrapolate the frozen clock across a network outage.
    const stamp = performance.now();
    // Continue ingesting and sampling while the canvas is off screen.
    if(!visible || document.hidden){
      tip=smoothed;
      const sample={time:time/1000,value:tip};
      direction=recordMotion(points,previousSample,sample,direction);
      previousSample=sample;
      if (!document.hidden && stamp-lastPublish>=250 && raw!==published){
        quote({start,target,targetOpen:targetOpen!,price:raw});published=raw;lastPublish=stamp;
      }
    } else if(!wasLive)wake();
    clock = Math.max(wasLive ? clock + (stamp - clockAt) / 1000 : visibleEnd, time / 1000); clockAt = stamp;
  }

  function connect() {
    if (abort.signal.aborted || socket || bootstrap || document.hidden) return;
    if (!navigator.onLine) return offline();
    reportStatus(feedState === "Reconnecting" || !firstPaint ? "Reconnecting" : "Connecting");
    try {
      const stream = new WebSocket("wss://data-stream.binance.vision/ws/btcusdt@aggTrade");
      socket = stream;
      receivedAt = performance.now();
      stream.onmessage = event => {
        if (socket !== stream) return;
        try {
          const trade = JSON.parse(event.data), value = Number(trade.p), time = Number(trade.T);
          if (trade.e !== "aggTrade" || trade.s !== "BTCUSDT" || !Number.isFinite(time) || !Number.isFinite(value) || value <= 0 ||
              time < start * 1000 || time >= (start + 900) * 1000 || time > exchangeNow() + staleMs) return;
          accept(time, value);
        } catch { /* Ignore malformed messages. */ }
      };
      stream.onerror = stream.onclose = () => { if (socket === stream) reconnect(); };
      void history(stream);
    } catch { reconnect(); }
  }

  async function history(stream: WebSocket, attempt = 0) {
    if (socket !== stream || bootstrap) return;
    // Only cold starts need the official opening candle. For an already
    // verified round, backfill the missing interval without blocking trades.
    const warm = targetOpen !== undefined;
    const cutoff = Math.min(exchangeNow(), (start + 900) * 1000 - 1);
    const requestAbort = new AbortController();
    bootstrap = requestAbort;
    const failed = () => {
      if (bootstrap !== requestAbort) return;
      bootstrap = undefined;
      requestAbort.abort();
      if (!warm) return reconnect();
      if (attempt < 2) historyTimer = window.setTimeout(() => void history(stream, attempt+1), 2000 * (attempt+1));
    };
    const fetchTimeout = window.setTimeout(failed, 5000);
    try {
      const url = "https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&startTime=" + start * 1000 + "&endTime=" + ((start + 900) * 1000 - 1);
      const load = async (interval: string, limit: number): Promise<Candle[]> => {
        const response = await fetch(url + "&interval=" + interval + "&limit=" + limit, {signal:requestAbort.signal, cache:"no-store"});
        if (!response.ok) throw new Error("Market data unavailable");
        return response.json();
      };
      const [candles, rounds] = await Promise.all([load("1s",900), warm ? undefined : load("15m",1)]);
      if (bootstrap !== requestAbort || socket !== stream) return;
      const snapshot = warm ? cutoff : Math.min((start + 900) * 1000 - 1, exchangeNow());
      const valid = candles.filter(c => c[0] >= start * 1000 && c[0] < (start + 900) * 1000 && c[0] <= snapshot)
        .sort((a, b) => a[0] - b[0]);
      if (!valid.length) throw new Error("Waiting for one-second history");
      if (valid.some(c => [c[2], c[3], c[4]].some(v => !Number.isFinite(Number(v)) || Number(v) <= 0))) throw new Error("Invalid history");
      if (warm) {
        // Preserve the live tail and never rewind price, clock or freshness.
        const restored: Point[] = [{time:start, value:target}];
        let value = target;
        for (const candle of valid) {
          const time = (candle[0] + 999) / 1000;
          if (time > cutoff / 1000 || time <= restored[restored.length-1].time) continue;
          value = ema(value, Number(candle[4]));
          appendKeyframe(restored, {time, value});
          low = Math.min(low, Number(candle[3])); high = Math.max(high, Number(candle[2]));
        }
        const end = restored[restored.length-1].time;
        if (end > start) {
          points = restored.concat(points.filter(point => point.time > end));
          previousSample = undefined; direction = 0; fixed = new Path2D(); committed = 0;
          wake();
        }
        return;
      }
      const opening = rounds?.[0];
      const openPrice = Number(opening?.[1]);
      if (!opening || opening[0] !== start * 1000 || typeof opening[1] !== "string" ||
          !Number.isFinite(openPrice) || openPrice <= 0) throw new Error("Missing round open");
      targetOpen ??= opening[1]; target = openPrice;
      low = Math.min(target, ...valid.map(c => Number(c[3]))); high = Math.max(target, ...valid.map(c => Number(c[2])));
      // The exact 15-minute Open is the immutable first point, never EMA-smoothed.
      points = [{ time: start, value: target }]; smoothed = target;
      for (const candle of valid) {
        // A 1s Close belongs at the end of its interval, not at the interval's Open.
        // For an unfinished candle, cap its display time at the exchange snapshot estimate.
        const sampleTime = Math.min(candle[0] + 999, snapshot) / 1000;
        if (sampleTime <= points[points.length - 1].time) continue;
        smoothed = ema(smoothed, Number(candle[4]));
        appendKeyframe(points, { time: sampleTime, value: smoothed });
      }
      raw = Number(valid[valid.length - 1][4]); tip = smoothed;
      lastTrade = valid[valid.length - 1][0];
      clock = points[points.length - 1].time; clockAt = performance.now(); visibleEnd = clock;
      const range = paddedRange(low, high); minY = range.min; maxY = range.max;
      previousSample = undefined; direction = 0; paintedMode = undefined; fixed=new Path2D();committed=0;
      wake();
      const pending = buffered;
      buffered = undefined;
      if (pending && stream.readyState === WebSocket.OPEN) accept(pending.time, pending.value);
    } catch { failed(); }
    finally {
      window.clearTimeout(fetchTimeout);
      if (bootstrap === requestAbort) bootstrap = undefined;
    }
  }
  void connect();
  return (preserveFrame = false) => {
    abort.abort(); releaseFeed(); window.clearInterval(watchdog); cancelAnimationFrame(frame);
    if(currentTrade===trade)currentTrade=undefined;
    panel.disconnect();visibility.disconnect();layers.disconnect();clearTimeout(wakeTimer);
    observer.disconnect(); document.removeEventListener("visibilitychange", refreshTimezone);
    window.clearTimeout(transitionTimer);
    outgoing.forEach(old => old.remove());
    if (preserveFrame && !firstPaint) {
      canvas.dataset.outgoing = "true";
      canvas.style.zIndex = "1";
      canvas.style.background = "#fff";
    } else canvas.remove();
    points = []; fixed=new Path2D();committed=0;
    if (preserveFrame) return;
    for (const element of [el.point, el.badge, el.targetLabel]) element.style.visibility = "hidden";
    for (const element of [...priceTicks, ...timeTicks]) element.hidden = true;
  };
}
