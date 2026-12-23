export type HapticStyle = 'light' | 'selection' | 'medium' | 'longPress' | 'success' | 'warning';

export const IOS_HAPTIC_ID = '__myhome_ios_taptic_switch';
let iosPrewarmHooked = false;

export function isTouchAppleDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIosUa = /iPad|iPhone|iPod/i.test(ua);
  const isIpadOs =
    navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1;
  return isIosUa || isIpadOs;
}

export function ensureIosTapticSwitchMounted(): {
  input: HTMLInputElement;
  label: HTMLLabelElement;
} | null {
  if (typeof document === 'undefined' || !document.body) return null;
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
      // Keep native switch geometry rendered inside the viewport behind page layers
      // so direct physical <label htmlFor> taps on modern iOS WebKit trigger Taptic feedback.
      input.style.cssText =
        'position:fixed;left:0;top:0;margin:0;padding:0;border:0;opacity:0.01;z-index:-1;';

      label = document.createElement('label');
      label.htmlFor = IOS_HAPTIC_ID;
      label.setAttribute('aria-hidden', 'true');
      label.style.cssText =
        'position:fixed;left:0;top:0;width:1px;height:1px;margin:0;padding:0;border:0;opacity:0.01;overflow:hidden;z-index:-1;';

      document.body.appendChild(input);
      document.body.appendChild(label);
    }

    return { input, label };
  } catch {
    return null;
  }
}

export function prewarmIosHaptics(): void {
  if (typeof document === 'undefined' || !isTouchAppleDevice()) return;
  if (document.body) {
    ensureIosTapticSwitchMounted();
  }
  if (!iosPrewarmHooked) {
    iosPrewarmHooked = true;
    const mountOnReady = () => {
      ensureIosTapticSwitchMounted();
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mountOnReady, { once: true });
    }
    document.addEventListener('pointerdown', mountOnReady, { passive: true, once: true });
  }
}

if (typeof window !== 'undefined') {
  prewarmIosHaptics();
}

function pulseIosTapticSwitch(): void {
  const nodes = ensureIosTapticSwitchMounted();
  if (!nodes) return;
  try {
    // Must stay synchronous within direct user tap so iOS WebKit honors Taptic feedback
    nodes.label.click();
  } catch {
    try {
      nodes.input.click();
    } catch {
      // ignore unsupported browsers
    }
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
          ? [24, 32, 36]
          : style === 'success'
            ? [14, 28, 20]
            : style === 'warning'
              ? [24, 36, 20]
              : style === 'medium'
                ? 20
                : style === 'selection'
                  ? 16
                  : 12;
      const fired = navigator.vibrate(pattern);
      if (fired) return;
    } catch {
      // fall through to iOS taptic attempt if applicable
    }
  }

  if (isTouchAppleDevice()) {
    pulseIosTapticSwitch();
  }
}
