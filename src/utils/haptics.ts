export type HapticStyle = 'light' | 'medium' | 'longPress' | 'success' | 'warning';

const IOS_HAPTIC_ID = '__myhome_ios_taptic_switch';
let iosPrewarmHooked = false;

export function isTouchAppleDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIosUa = /iPad|iPhone|iPod/i.test(ua);
  const isIpadOs =
    navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1;
  return isIosUa || isIpadOs;
}

function ensureIosTapticSwitchMounted(): HTMLLabelElement | null {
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
      // Keep inside viewport (1x1 clipped) so WebKit does not skip off-screen controls
      input.style.cssText =
        'position:fixed;left:0;top:0;width:2px;height:2px;margin:0;padding:0;border:0;opacity:0.001;clip-path:inset(50%);overflow:hidden;pointer-events:none;z-index:-1;';

      label = document.createElement('label');
      label.htmlFor = IOS_HAPTIC_ID;
      label.setAttribute('aria-hidden', 'true');
      label.style.cssText =
        'position:fixed;left:0;top:0;width:2px;height:2px;margin:0;padding:0;border:0;opacity:0.001;clip-path:inset(50%);overflow:hidden;pointer-events:none;z-index:-1;';

      document.body.appendChild(input);
      document.body.appendChild(label);
    }

    return label;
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
  const label = ensureIosTapticSwitchMounted();
  if (!label) return;
  try {
    // Must stay synchronous within user interaction so iOS Safari honors Taptic feedback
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
  }
}
