import React, { useId } from 'react';
import { SupermarketId } from '../types/home';

interface SupermarketLogoProps {
  store: SupermarketId;
  className?: string;
}

export function SupermarketLogo({ store, className = 'w-6 h-6' }: SupermarketLogoProps) {
  const uid = useId();
  const insGradId = `insGrad-${uid}`;
  const mdGradId = `mdGrad-${uid}`;

  if (store === 'ins') {
    return (
      <svg
        viewBox="0 0 40 40"
        className={`${className} shrink-0 select-none`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={insGradId} x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="36" height="36" rx="10" fill={`url(#${insGradId})`} />
        {/* Stylized iN's lettering */}
        <circle cx="9.2" cy="11.2" r="1.65" fill="#FACC15" />
        <rect x="7.8" y="14.2" width="2.8" height="10.2" rx="1.2" fill="#FFFFFF" />
        <path
          d="M13.2 24.4V14.2H16.1L20.4 20.3V14.2H23.1V24.4H20.2L15.9 18.2V24.4H13.2Z"
          fill="#FFFFFF"
        />
        <path d="M25.1 13.6L26.5 11.4" stroke="#FACC15" strokeWidth="1.9" strokeLinecap="round" />
        <path
          d="M26.6 22.8C27.4 23.6 28.6 24.1 29.8 24.1C31.2 24.1 32 23.5 32 22.7C32 21.8 31.1 21.5 29.5 21.1C27.5 20.6 26.2 19.8 26.2 18.1C26.2 16.3 27.7 15.1 29.9 15.1C31.3 15.1 32.5 15.5 33.4 16.2L32.2 18.1C31.5 17.5 30.6 17.2 29.8 17.2C28.8 17.2 28.3 17.6 28.3 18.1C28.3 18.8 29 19 30.6 19.4C32.7 19.9 34 20.7 34 22.6C34 24.7 32.3 26.1 29.7 26.1C27.9 26.1 26.4 25.5 25.3 24.5L26.6 22.8Z"
          fill="#FFFFFF"
        />
        {/* Signature iN's smile curve */}
        <path
          d="M10.5 28.4C15.5 32.2 24.5 32.2 29.5 28.4"
          stroke="#FACC15"
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    );
  }

  if (store === 'md') {
    return (
      <svg
        viewBox="0 0 40 40"
        className={`${className} shrink-0 select-none`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={mdGradId} x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#005BB5" />
            <stop offset="100%" stopColor="#003B7A" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="36" height="36" rx="10" fill={`url(#${mdGradId})`} />
        {/* Signature MD yellow stripe */}
        <rect x="7" y="28.5" width="26" height="3.2" rx="1.6" fill="#FFD100" />
        {/* Bold geometric MD */}
        <path
          d="M7.2 25.2V12.2H11.1L13.8 18.4L16.5 12.2H20.4V25.2H17.3V17.4L14.7 23.2H12.9L10.3 17.4V25.2H7.2Z"
          fill="#FFFFFF"
        />
        <path
          d="M22.5 12.2H27.1C31.1 12.2 33.4 14.5 33.4 18.7C33.4 22.9 31.1 25.2 27.1 25.2H22.5V12.2ZM25.8 15V22.4H27C29.1 22.4 30.1 21.1 30.1 18.7C30.1 16.3 29.1 15 27 15H25.8Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  // Conad iconic red-orange-gold Margherita (daisy) on crisp white badge
  return (
    <svg
      viewBox="0 0 40 40"
      className={`${className} shrink-0 select-none`}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="36" height="36" rx="10" fill="#FFFFFF" />
      <rect
        x="2.6"
        y="2.6"
        width="34.8"
        height="34.8"
        rx="9.4"
        fill="none"
        stroke="#FCA5A5"
        strokeWidth="1.2"
      />
      {/* 6 rounded Conad daisy petals */}
      <g transform="translate(20 20)">
        <ellipse cx="0" cy="-8.2" rx="3.9" ry="6.2" fill="#E20714" transform="rotate(0)" />
        <ellipse cx="0" cy="-8.2" rx="3.9" ry="6.2" fill="#EE4314" transform="rotate(60)" />
        <ellipse cx="0" cy="-8.2" rx="3.9" ry="6.2" fill="#F06C00" transform="rotate(120)" />
        <ellipse cx="0" cy="-8.2" rx="3.9" ry="6.2" fill="#E20714" transform="rotate(180)" />
        <ellipse cx="0" cy="-8.2" rx="3.9" ry="6.2" fill="#EE4314" transform="rotate(240)" />
        <ellipse cx="0" cy="-8.2" rx="3.9" ry="6.2" fill="#F06C00" transform="rotate(300)" />
        <circle cx="0" cy="0" r="5" fill="#FED404" stroke="#FFFFFF" strokeWidth="1.1" />
      </g>
    </svg>
  );
}
