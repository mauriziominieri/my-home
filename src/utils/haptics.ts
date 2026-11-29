export type HapticStyle = 'light' | 'medium' | 'longPress' | 'success' | 'warning';

const IOS_HAPTIC_ID = '__myhome_ios_taptic_switch';

function isTouchAppleDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIosUa = /iPad|iPhone|iPod/i.test(ua);
  const isIpadOs =
    navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1;
  return isIosUa || isIpadOs;
}

function pulseIosTapticSwitch(): void {
  if (typeof document === 'undefined' || !document.body) return;
  try {
    let input = document.getElementById(IOS_HAPTIC_ID) as HTMLInputElement | null;
    let label = document.querySelector(
      `label[for="${IOS_HAPTIC_ID}"]`
    ) as HTMLLabelElement | null;

    if (!input || !label) {
      input = document.createElement('input');
      input.type = 'checkbox';
      input.id = IOS_HAPTIC_ID;
      input.setAttribute('switch', '');
      input.setAttribute('aria-hidden', 'true');
      input.tabIndex = -1;
      input.style.cssText =
        'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;';

      label = document.createElement('label');
      label.htmlFor = IOS_HAPTIC_ID;
      label.setAttribute('aria-hidden', 'true');
      label.style.cssText =
        'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;';

      document.body.appendChild(input);
      document.body.appendChild(label);
    }

    label.click();
  } catch {
    // ignore unsupported browsers
  }
}

export function triggerHaptic(style: HapticStyle = 'light'): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;

  const canVibrate =
    'vibrate' in navigator && typeof navigator.vibrate === 'function';

  if (canVibrate) {
    try {
      const pattern: number | number[] =
        style === 'longPress'
          ? [14, 34, 22]
          : style === 'success'
            ? [10, 28, 16]
            : style === 'warning'
              ? [22, 36, 18]
              : style === 'medium'
                ? 18
                : 10;
      const fired = navigator.vibrate(pattern);
      if (fired) return;
    } catch {
      // fall through to iOS taptic attempt if applicable
    }
  }

  if (isTouchAppleDevice()) {
    pulseIosTapticSwitch();
    if (style === 'longPress' || style === 'success') {
      window.setTimeout(() => {
        pulseIosTapticSwitch();
      }, 65);
    }
  }
}
