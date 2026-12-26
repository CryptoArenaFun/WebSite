// ver02 fork of src/theme/useAmountPicker.ts at #130. Keep production input behavior isolated.
import { useLayoutEffect, useRef, useState } from 'react';
import { quiet } from '../../src/theme/motion';
import { amountViewportFit } from '../../src/home/amount-viewport';

const scrollRestoreTrial = new URLSearchParams(location.search).get('scrollfix') !== '0';

export function useAmountPicker() {
  const [percentOpen, setPercentOpen] = useState(false);
  const amountEditOrigin = useRef<{ x: number; y: number; height: number } | null>(null);
  const pendingScrollRestore = useRef<(() => void) | null>(null);
  const amountField = useRef<HTMLDivElement>(null);
  const amountInput = useRef<HTMLInputElement>(null);
  const percentPicker = useRef<HTMLDivElement>(null);
  const payoutBox = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!percentOpen) return;
    const viewport = window.visualViewport;
    const picker = percentPicker.current;
    const field = amountField.current;
    const payout = payoutBox.current;
    const shell = field?.closest<HTMLElement>('.shell');
    const origin = amountEditOrigin.current;
    if (!picker || !field || !payout || !shell || !origin) return;
    const height = () => viewport?.height ?? window.innerHeight;
    const width = () => viewport?.width ?? window.innerWidth;
    const reducedMotion = quiet();
    const motion: ScrollBehavior = reducedMotion ? 'instant' : 'smooth';
    let baseline = Math.max(origin.height, height());
    let previousWidth = width();
    let keyboardWasOpen = false;
    let fitFrame = 0;
    let settleTimer = 0;
    let extra = 0;
    let lastRequested = Number.NaN;
    let lastGeometry = '';
    let densityGeometry = '';
    let tooShort = false;
    let closing = false;
    let manualScroll = false;
    let gestureScrolled = false;
    let lastGestureScroll = -Infinity;
    let touchOrigin: { x: number; y: number } | null = null;
    const releaseAutoScroll = () => {
      if (manualScroll) return;
      manualScroll = true;
      // Trial: keep the temporary scroll range stable until the editor closes.
      if (!scrollRestoreTrial) {
        extra = 0;
        shell.style.removeProperty('--amount-edit-extra');
      }
      window.cancelAnimationFrame(fitFrame);
      fitFrame = 0;
      window.clearTimeout(settleTimer);
    };
    const touchStart = (event: TouchEvent) => {
      const target = event.target;
      if (
        event.touches.length !== 1 ||
        (target instanceof Element && target.closest('input[type="range"]'))
      ) {
        touchOrigin = null;
        return;
      }
      const finger = event.touches[0];
      gestureScrolled = false;
      touchOrigin = { x: finger.clientX, y: finger.clientY };
    };
    const touchMove = (event: TouchEvent) => {
      if (!touchOrigin || event.touches.length !== 1) return;
      const finger = event.touches[0];
      const dx = Math.abs(finger.clientX - touchOrigin.x),
        dy = Math.abs(finger.clientY - touchOrigin.y);
      if (dy >= 6 && dy >= dx) {
        gestureScrolled = true;
        lastGestureScroll = performance.now();
        releaseAutoScroll();
      }
    };
    const touchEnd = () => {
      if (scrollRestoreTrial && gestureScrolled) lastGestureScroll = performance.now();
      touchOrigin = null;
    };
    const wheelScroll = (event: WheelEvent) => {
      if (!event.ctrlKey && Math.abs(event.deltaY) > 0) releaseAutoScroll();
    };
    const scrollKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest('input,textarea,select,[contenteditable="true"]'))
        return;
      if (
        ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(event.key) ||
        (event.key === ' ' && !(target instanceof Element && target.closest('button,a,[role="button"]')))
      )
        releaseAutoScroll();
    };
    let outsidePointer: number | null = null;
    let outsideTimer = 0;
    let keyboardDismissedDuringTap = false;
    shell.dataset.amountEditing = 'true';
    const close = () => {
      if (closing) return;
      closing = true;
      amountInput.current?.blur();
      setPercentOpen(false);
    };
    const bounds = () => {
      const top = viewport?.offsetTop ?? 0;
      const bottom = top + height();
      return { top, bottom };
    };
    const fit = () => {
      fitFrame = 0;
      if (closing || manualScroll || outsidePointer !== null) return;
      const visible = bounds();
      const available = visible.bottom - visible.top;
      const geometryKey = Math.round(available) + ':' + Math.round(width());
      if (densityGeometry !== geometryKey) {
        densityGeometry = geometryKey;
        shell.dataset.amountDensity = available < 310 ? 'tight' : available < 430 ? 'compact' : 'normal';
      }
      // Prefer the original appearance, but compact based on measured content, not width guesses.
      const regionHeight = () => payout.getBoundingClientRect().bottom - field.getBoundingClientRect().top;
      if (regionHeight() > available - 16 && shell.dataset.amountDensity === 'normal')
        shell.dataset.amountDensity = 'compact';
      if (regionHeight() > available - 16 && shell.dataset.amountDensity === 'compact')
        shell.dataset.amountDensity = 'tight';
      const top = field.getBoundingClientRect().top;
      const bottom = payout.getBoundingClientRect().bottom;
      const scrollY = window.scrollY;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const result = amountViewportFit(top, bottom, visible.top, visible.bottom, scrollY, maxScroll);
      const wasTooShort = tooShort;
      tooShort = !result.fits;
      const geometry = [
        Math.round(top + scrollY),
        Math.round(bottom + scrollY),
        Math.round(available),
        Math.round(width()),
      ].join(':');
      if (tooShort && wasTooShort && geometry === lastGeometry) return;
      lastGeometry = geometry;
      if (result.extra > 0) {
        extra += result.extra;
        shell.style.setProperty('--amount-edit-extra', extra + 'px');
      }
      if (Math.abs(result.target - scrollY) <= 1) {
        lastRequested = Number.NaN;
        return;
      }
      // Do not restart animations or fight the browser's own focus scroll.
      if (Math.abs(result.target - lastRequested) <= 0.5 && result.extra === 0) return;
      lastRequested = result.target;
      window.scrollTo({ left: window.scrollX, top: result.target, behavior: 'instant' });
    };
    const scheduleFit = () => {
      if (!fitFrame && !closing && !manualScroll && outsidePointer === null)
        fitFrame = window.requestAnimationFrame(fit);
    };
    const settle = () => {
      if (manualScroll || closing) return;
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        lastRequested = Number.NaN;
        scheduleFit();
      }, 180);
    };
    // Only reserve the obscured part of the layout viewport. Mobile browsers can
    // pan the visual viewport themselves, so counting the entire keyboard twice
    // leaves empty space after the final action.
    const syncKeyboardClearance = () => {
      const visibleBottom = (viewport?.offsetTop ?? 0) + height();
      // The visual viewport may pan inside an unchanged scroll root on Android.
      // Reserve the full obscured layout height, independent of transient pan,
      // and use the actual scroll-root height even if innerHeight is stale.
      const scrollRoot = document.scrollingElement ?? document.documentElement;
      const clearance = scrollRestoreTrial
        ? Math.ceil(
            Math.max(0, scrollRoot.clientHeight - height(), window.innerHeight - height()) +
              Math.max(0, -(viewport?.offsetTop ?? 0)),
          )
        : Math.ceil(Math.max(0, window.innerHeight - visibleBottom));
      const value = clearance + 'px';
      if (shell.style.getPropertyValue('--amount-keyboard-clearance') !== value)
        shell.style.setProperty('--amount-keyboard-clearance', value);
    };
    const keyboardResize = () => {
      if (closing) return;
      const current = height(),
        currentWidth = width();
      if (Math.abs(currentWidth - previousWidth) > 35 || (viewport && Math.abs(viewport.scale - 1) > 0.05)) {
        baseline = current;
        previousWidth = currentWidth;
      }
      if (!keyboardWasOpen) baseline = Math.max(baseline, current);
      const lostHeight = baseline - current;
      const visibleLoss = window.innerHeight - current;
      // Keep the document-end action reachable even when the keyboard overlays the layout viewport.
      syncKeyboardClearance();
      if (lostHeight > 120 || visibleLoss > 120) {
        keyboardWasOpen = true;
        shell.dataset.amountKeyboard = 'true';
      } else if (keyboardWasOpen && lostHeight < 70 && visibleLoss < 70) {
        // A browser may dismiss its keyboard while a touch pan is in progress.
        // Treat that as a viewport change, not a request to close the picker.
        if (
          scrollRestoreTrial &&
          gestureScrolled &&
          (touchOrigin !== null || performance.now() - lastGestureScroll < 450)
        ) {
          keyboardWasOpen = false;
          keyboardDismissedDuringTap = false;
          delete shell.dataset.amountKeyboard;
          baseline = current;
          return;
        }
        if (outsidePointer !== null) {
          keyboardDismissedDuringTap = true;
          return;
        }
        close();
        return;
      }
      lastRequested = Number.NaN;
      scheduleFit();
      settle();
    };
    const onViewportScroll = () => {
      if (!closing) syncKeyboardClearance();
      scheduleFit();
      settle();
    };
    const observer = new ResizeObserver(scheduleFit);
    observer.observe(field);
    observer.observe(picker);
    observer.observe(payout);
    viewport?.addEventListener('resize', keyboardResize);
    viewport?.addEventListener('scroll', onViewportScroll);
    window.addEventListener('resize', keyboardResize);
    window.addEventListener('scroll', onViewportScroll, { passive: true });
    keyboardResize();
    // Opening on focus can move the input before release. The native click then
    // targets the common ancestor of the field and the newly visible picker.
    const control = field.closest('.amount-control') ?? field;
    const isOutside = (target: EventTarget | null) =>
      target instanceof Node && !control.contains(target) && !picker.contains(target) &&
      !(target instanceof HTMLLabelElement && target.control === amountInput.current);
    const outside = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0 || !isOutside(event.target)) return;
      window.clearTimeout(outsideTimer);
      outsidePointer = event.pointerId;
      keyboardDismissedDuringTap = false;
      window.cancelAnimationFrame(fitFrame);
      fitFrame = 0;
      window.clearTimeout(settleTimer);
    };
    // Cancel only the mouse focus transfer. Canceling a touch pointerdown can
    // suppress WebKit's native click, leaving both the button and editor stuck.
    const keepFocus = (event: MouseEvent) => {
      if (
        outsidePointer !== null && event.button === 0 && event.cancelable &&
        isOutside(event.target) &&
        event.target instanceof Element &&
        event.target.closest('button:not(:disabled),a[href],[role="button"]')
      )
        event.preventDefault();
    };
    const outsideUp = (event: PointerEvent) => {
      if (event.pointerId !== outsidePointer) return;
      outsideTimer = window.setTimeout(() => {
        outsidePointer = null;
        if (
          keyboardDismissedDuringTap &&
          !(
            scrollRestoreTrial &&
            gestureScrolled &&
            (touchOrigin !== null || performance.now() - lastGestureScroll < 450)
          )
        )
          close();
        else scheduleFit();
      }, 350);
    };
    const outsideCancel = (event: PointerEvent) => {
      if (event.pointerId !== outsidePointer) return;
      window.clearTimeout(outsideTimer);
      outsidePointer = null;
      if (
        keyboardDismissedDuringTap &&
        !(
          scrollRestoreTrial &&
          gestureScrolled &&
          (touchOrigin !== null || performance.now() - lastGestureScroll < 450)
        )
      )
        close();
      else scheduleFit();
    };
    const outsideClick = (event: MouseEvent) => {
      if (!isOutside(event.target)) return;
      if (scrollRestoreTrial && gestureScrolled && performance.now() - lastGestureScroll < 450) return;
      window.clearTimeout(outsideTimer);
      // Close after native dispatch and the clicked element's React handler.
      outsideTimer = window.setTimeout(close, 0);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || (event.key === 'Enter' && event.target === amountInput.current)) close();
    };
    document.addEventListener('touchstart', touchStart, { capture: true, passive: true });
    document.addEventListener('touchmove', touchMove, { capture: true, passive: true });
    document.addEventListener('touchend', touchEnd, { capture: true, passive: true });
    document.addEventListener('touchcancel', touchEnd, { capture: true, passive: true });
    document.addEventListener('wheel', wheelScroll, { capture: true, passive: true });
    document.addEventListener('keydown', scrollKey, true);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('mousedown', keepFocus, true);
    document.addEventListener('pointerup', outsideUp, true);
    document.addEventListener('pointercancel', outsideCancel, true);
    document.addEventListener('click', outsideClick, true);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('touchstart', touchStart, true);
      document.removeEventListener('touchmove', touchMove, true);
      document.removeEventListener('touchend', touchEnd, true);
      document.removeEventListener('touchcancel', touchEnd, true);
      document.removeEventListener('wheel', wheelScroll, true);
      document.removeEventListener('keydown', scrollKey, true);
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('mousedown', keepFocus, true);
      document.removeEventListener('pointerup', outsideUp, true);
      document.removeEventListener('pointercancel', outsideCancel, true);
      document.removeEventListener('click', outsideClick, true);
      window.clearTimeout(outsideTimer);
      document.removeEventListener('keydown', escape);
      viewport?.removeEventListener('resize', keyboardResize);
      viewport?.removeEventListener('scroll', onViewportScroll);
      window.removeEventListener('resize', keyboardResize);
      window.removeEventListener('scroll', onViewportScroll);
      observer.disconnect();
      window.cancelAnimationFrame(fitFrame);
      window.clearTimeout(settleTimer);
      amountEditOrigin.current = null;
      const collapsedAt = performance.now() + (reducedMotion ? 0 : 180);
      // Keep the temporary scroll room until the single return animation finishes.
      let restoreSettleTimer = 0;
      let deadline = 0;
      let finishFrame = 0;
      let restoring = false;
      const cancelRestore = () => {
        window.clearTimeout(restoreSettleTimer);
        window.clearTimeout(deadline);
        window.cancelAnimationFrame(finishFrame);
        viewport?.removeEventListener('resize', onRestoreResize);
        window.removeEventListener('resize', onRestoreResize);
        shell.style.removeProperty('--amount-edit-extra');
        shell.style.removeProperty('--amount-keyboard-clearance');
        delete shell.dataset.amountDensity;
        delete shell.dataset.amountEditing;
        delete shell.dataset.amountKeyboard;
        if (pendingScrollRestore.current === cancelRestore) pendingScrollRestore.current = null;
      };
      const restore = () => {
        if (restoring) return;
        if (performance.now() < collapsedAt) {
          restoreSettleTimer = window.setTimeout(restore, Math.ceil(collapsedAt - performance.now()));
          return;
        }
        restoring = true;
        delete shell.dataset.amountDensity;
        window.clearTimeout(restoreSettleTimer);
        window.clearTimeout(deadline);
        viewport?.removeEventListener('resize', onRestoreResize);
        window.removeEventListener('resize', onRestoreResize);
        if (Math.abs(window.scrollY - origin.y) <= 2 && Math.abs(window.scrollX - origin.x) <= 2) {
          cancelRestore();
          return;
        }
        window.scrollTo({ left: origin.x, top: origin.y, behavior: motion });
        const began = performance.now();
        const finish = () => {
          if (Math.abs(window.scrollY - origin.y) <= 2 || performance.now() - began > 600) {
            cancelRestore();
            return;
          }
          finishFrame = window.requestAnimationFrame(finish);
        };
        finishFrame = window.requestAnimationFrame(finish);
      };
      const onRestoreResize = () => {
        window.clearTimeout(restoreSettleTimer);
        if (height() >= origin.height - 70 && window.innerHeight - height() < 70)
          restoreSettleTimer = window.setTimeout(
            restore,
            Math.max(140, Math.ceil(collapsedAt - performance.now())),
          );
      };
      if (scrollRestoreTrial) {
        // Wait for the disclosure and keyboard to settle; restore once using
        // the final document scroll range rather than temporary editing space.
        let lastResize = performance.now();
        let trialFrame = 0;
        let trialCancelled = false;
        let released = false;
        const started = performance.now();
        const noteResize = () => {
          lastResize = performance.now();
        };
        const stopTrial = () => {
          trialCancelled = true;
          window.cancelAnimationFrame(trialFrame);
          viewport?.removeEventListener('resize', noteResize);
          window.removeEventListener('resize', noteResize);
          document.removeEventListener('pointerdown', stopTrial, true);
          document.removeEventListener('wheel', stopTrial, true);
          if (pendingScrollRestore.current === stopTrial) pendingScrollRestore.current = null;
          if (!released) cancelRestore();
        };
        const returnToOrigin = () => {
          stopTrial();
          const root = document.scrollingElement ?? document.documentElement;
          const target = Math.max(0, Math.min(origin.y, root.scrollHeight - root.clientHeight));
          window.scrollTo({ left: origin.x, top: target, behavior: motion });
        };
        const tick = () => {
          if (trialCancelled) return;
          const elapsed = performance.now() - started;
          const keyboardGone = !keyboardWasOpen || height() >= origin.height - 100;
          if (
            performance.now() < collapsedAt ||
            elapsed < 200 ||
            ((!keyboardGone || performance.now() - lastResize < 160) && elapsed < 1800)
          ) {
            trialFrame = window.requestAnimationFrame(tick);
            return;
          }
          // On short screens removing the keyboard reserve can clamp scrollY.
          // WebKit can cancel a smooth scroll started in that same frame.
          // Keep the pointer/wheel cancellation hooks until the return starts.
          const before = window.scrollY;
          cancelRestore();
          released = true;
          if (!reducedMotion && window.scrollY < before)
            trialFrame = window.requestAnimationFrame(returnToOrigin);
          else returnToOrigin();
        };
        pendingScrollRestore.current = stopTrial;
        viewport?.addEventListener('resize', noteResize);
        window.addEventListener('resize', noteResize);
        document.addEventListener('pointerdown', stopTrial, true);
        document.addEventListener('wheel', stopTrial, true);
        trialFrame = window.requestAnimationFrame(tick);
        return;
      }
      pendingScrollRestore.current = cancelRestore;
      viewport?.addEventListener('resize', onRestoreResize);
      window.addEventListener('resize', onRestoreResize);
      deadline = window.setTimeout(() => {
        if (height() >= origin.height - 70 || window.innerHeight - height() < 70) restore();
        else cancelRestore();
      }, 1400);
      onRestoreResize();
    };
  }, [percentOpen]);
  const captureAmountOrigin = () => {
    if (percentOpen || amountEditOrigin.current) return;
    pendingScrollRestore.current?.();
    amountEditOrigin.current = {
      x: window.scrollX,
      y: window.scrollY,
      height: window.visualViewport?.height ?? window.innerHeight,
    };
  };
  const openAmountPicker = () => {
    captureAmountOrigin();
    setPercentOpen(true);
  };
  return {
    percentOpen,
    setPercentOpen,
    amountField,
    amountInput,
    percentPicker,
    payoutBox,
    captureAmountOrigin,
    openAmountPicker,
  };
}
