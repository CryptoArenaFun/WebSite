// Display only. The exchange clock, candle boundaries and IDs stay absolute.
const pad = (n:number) => String(n).padStart(2,'0');
export function day(ms:number, daysBack=0) {
  const d = new Date(ms);
  // Shift calendar fields, not elapsed hours across a DST change.
  const key = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()-daysBack);
  return new Date(key).toISOString().slice(0,10);
}
export function clock(ms:number, seconds=false) {
  const d = new Date(ms);
  return pad(d.getHours())+':'+pad(d.getMinutes())+(seconds?':'+pad(d.getSeconds()):'');
}
let calendar = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric'});
export const date = (ms:number) => calendar.format(ms);
export function offsetLabel(ms:number) {
  const n = -new Date(ms).getTimezoneOffset();
  return 'UTC'+(n<0?'−':'+')+pad(Math.floor(Math.abs(n)/60))+':'+pad(Math.abs(n)%60);
}
export function detailZone(start:number,end:number) {
  const a=offsetLabel(start), b=offsetLabel(end);
  return a===b ? a : a+' → '+b;
}
export function utcCandle(start:number,end:number) {
  const iso = new Date(start).toISOString();
  return iso.slice(0,10)+' · '+iso.slice(11,16)+'–'+new Date(end).toISOString().slice(11,16);
}

const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
let zone = deviceZone();
export const readZone = () => zone;
const subscribers = new Set<()=>void>();
export function watchZone(listener:()=>void) {
  subscribers.add(listener);
  return () => { subscribers.delete(listener); };
}
if (typeof window !== 'undefined') {
  const check = () => {
    if (document.hidden) return;
    const next = deviceZone();
    if (zone === next) return;
    zone = next;
    calendar = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric'});
    for (const fn of [...subscribers]) fn();
  };
  window.addEventListener('focus',check);
  window.addEventListener('pageshow',check);
  document.addEventListener('visibilitychange',check);
  window.setInterval(check,60000);
}
