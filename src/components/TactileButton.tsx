import React, { useEffect } from 'react';
import {
  ensureIosTapticSwitchMounted,
  HapticStyle,
  IOS_HAPTIC_ID,
  isTouchAppleDevice,
  triggerHaptic,
} from '../utils/haptics';

interface TactileButtonProps {
  haptic?: HapticStyle;
  disabled?: boolean;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  className?: string;
  title?: string;
  'aria-label'?: string;
  children: React.ReactNode;
}

/**
 * Renders a native <button> on Android/Desktop (using navigator.vibrate) and a
 * real <label htmlFor={IOS_HAPTIC_ID}> on iPhone/iPad so the user's physical finger
 * tap activates the native <input type="checkbox" switch> directly without relying
 * on synthetic label.click() calls blocked by modern iOS WebKit.
 */
export function TactileButton({
  haptic = 'light',
  disabled = false,
  onClick,
  className = '',
  title,
  'aria-label': ariaLabel,
  children,
}: TactileButtonProps) {
  const isIos = typeof navigator !== 'undefined' && isTouchAppleDevice();

  useEffect(() => {
    if (isIos) ensureIosTapticSwitchMounted();
  }, [isIos]);

  if (isIos) {
    return (
      <label
        htmlFor={disabled ? undefined : IOS_HAPTIC_ID}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled || undefined}
        aria-label={ariaLabel}
        title={title}
        onClick={(e) => {
          if (disabled) {
            e.preventDefault();
            return;
          }
          // Let the native <label htmlFor> toggle the <input type="checkbox" switch> directly
          // from this real physical touch event to engage the Taptic Engine.
          onClick?.(e);
        }}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            ensureIosTapticSwitchMounted()?.input.click();
            onClick?.(e as unknown as React.MouseEvent<HTMLElement>);
          }
        }}
        className={`${className} select-none ${disabled ? 'pointer-events-none opacity-50' : ''}`}
      >
        {children}
      </label>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={ariaLabel}
      title={title}
      onClick={(e) => {
        triggerHaptic(haptic);
        onClick?.(e);
      }}
      className={className}
    >
      {children}
    </button>
  );
}
