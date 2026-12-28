import React, { useId, useState } from 'react';

const LOGO_HEIGHT_CLASSES = {
  sm: 'h-6',
  md: 'h-7',
  lg: 'h-9',
};

const MARK_SIZE_CLASSES = {
  sm: 'w-7 h-7',
  md: 'w-8 h-8',
  lg: 'w-10 h-10',
};

/**
 * Brand logo using assets in frontend/public/ (babari-logo.png, babari-logo-white.png,
 * babari-mark.png) with a proportional geometric monogram SVG fallback if the PNG is unavailable.
 */
export default function BabariLogo({
  darkHero = false,
  showTagline = true,
  compact = false,
  size = 'md',
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const uid = useId().replace(/:/g, '');
  const gradTopId = `babari-lobe-top-${uid}`;
  const gradBotId = `babari-lobe-bot-${uid}`;

  const heightClass = LOGO_HEIGHT_CLASSES[size] || LOGO_HEIGHT_CLASSES.md;
  const markSizeClass = MARK_SIZE_CLASSES[size] || MARK_SIZE_CLASSES.md;

  const imgSrc = compact
    ? darkHero
      ? '/babari-icon.png'
      : '/babari-mark.png'
    : darkHero
      ? '/babari-logo-white.png'
      : '/babari-logo.png';

  const FallbackSvgMark = () => (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={`${compact ? markSizeClass : heightClass} w-auto shrink-0`}
    >
      <defs>
        <linearGradient id={gradTopId} x1="4" y1="3" x2="26" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={darkHero ? '#FFFFFF' : '#1E293B'} />
          <stop offset="100%" stopColor={darkHero ? '#CBD5E1' : '#334155'} />
        </linearGradient>
        <linearGradient id={gradBotId} x1="12" y1="18" x2="36" y2="37" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={darkHero ? '#E2E8F0' : '#334155'} />
          <stop offset="100%" stopColor={darkHero ? '#94A3B8' : '#0F172A'} />
        </linearGradient>
      </defs>
      {/* Interlocking two-lobe geometric monogram matching babari silhouette */}
      <path
        d="M5 4H16.5C22.299 4 27 8.701 27 14.5C27 15.8 26.75 17 26.3 18.1C20.8 18.1 15.6 20.8 12.6 25.4C11.4 25.8 10.1 26 8.8 26H5V4Z"
        fill={`url(#${gradTopId})`}
      />
      <path
        d="M12.6 25.4C15.6 20.8 20.8 18.1 26.3 18.1C31.9 18.4 36.2 22.9 36.2 28.4C36.2 34.1 31.6 38.6 25.8 38.6H12.6V25.4Z"
        fill={`url(#${gradBotId})`}
      />
    </svg>
  );

  if (compact) {
    if (!imgFailed) {
      return (
        <img
          src={imgSrc}
          alt="babari"
          onError={() => setImgFailed(true)}
          className={`${markSizeClass} object-contain shrink-0`}
        />
      );
    }
    return <FallbackSvgMark />;
  }

  return (
    <div className="inline-flex flex-col items-start gap-1 shrink-0 select-none">
      {!imgFailed ? (
        <img
          src={imgSrc}
          alt="babari"
          onError={() => setImgFailed(true)}
          className={`${heightClass} w-auto object-contain object-left block`}
        />
      ) : (
        <div className="inline-flex items-center gap-2.5">
          <FallbackSvgMark />
          <span
            className={`text-[22px] font-bold tracking-[-0.04em] leading-none lowercase ${
              darkHero ? 'text-white' : 'text-[#1F2937]'
            }`}
          >
            babari
          </span>
        </div>
      )}

      {showTagline && (
        <span
          className={`text-[10.5px] font-medium tracking-tight leading-tight ${
            darkHero ? 'text-white/75' : 'text-light-on-surface-variant'
          }`}
        >
          Connecting Value. Creating More.
        </span>
      )}
    </div>
  );
}
