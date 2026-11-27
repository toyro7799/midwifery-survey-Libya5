import React, { useRef } from 'react';

interface MidwiferyLogoProps {
  onSecretTrigger?: () => void;
  size?: 'sm' | 'md' | 'lg';
  showTitle?: boolean;
}

export const MidwiferyLogo: React.FC<MidwiferyLogoProps> = ({
  onSecretTrigger,
  size = 'md',
  showTitle = true,
}) => {
  const tapCountRef = useRef(0);
  const lastTapRef = useRef(0);

  const handleTap = () => {
    if (!onSecretTrigger) return;
    const now = Date.now();
    if (now - lastTapRef.current <= 1200) {
      tapCountRef.current += 1;
    } else {
      tapCountRef.current = 1;
    }
    lastTapRef.current = now;

    if (tapCountRef.current >= 8) {
      tapCountRef.current = 0;
      lastTapRef.current = 0;
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(40);
        } catch {
          // Ignore if blocked
        }
      }
      onSecretTrigger();
    }
  };

  const dims =
    size === 'lg' ? 'w-16 h-16' : size === 'sm' ? 'w-9 h-9' : 'w-10 h-10';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <button
        type="button"
        onClick={handleTap}
        aria-label="شعار رحلة القبالة في ليبيا"
        style={{ touchAction: 'manipulation' }}
        className={`${dims} rounded-2xl flex items-center justify-center shrink-0 cursor-default focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]`}
      >
        <svg
          viewBox="0 0 64 64"
          fill="none"
          className="w-full h-full"
          aria-hidden="true"
        >
          <rect width="64" height="64" rx="18" fill="#0F4C5C" />
          <path
            d="M32 14C24.5 14 19 19.8 19 27.2C19 36.8 32 49 32 49C32 49 45 36.8 45 27.2C45 19.8 39.5 14 32 14Z"
            fill="#2A9D8F"
            fillOpacity="0.28"
            stroke="#FBFAF7"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path
            d="M32 21.5C28.8 21.5 26.2 24.1 26.2 27.3C26.2 31.8 32 37.2 32 37.2C32 37.2 37.8 31.8 37.8 27.3C37.8 24.1 35.2 21.5 32 21.5Z"
            fill="#5FBFA9"
          />
          <circle cx="32" cy="26.5" r="2.5" fill="#FBFAF7" />
        </svg>
      </button>
      {showTitle && (
        <span className="text-base sm:text-lg font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0">
          رحلة القبالة في ليبيا
        </span>
      )}
    </div>
  );
};
