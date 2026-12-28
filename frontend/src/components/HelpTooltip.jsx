import React, { useEffect, useId, useRef, useState } from 'react';
import { HelpCircle } from 'lucide-react';

/**
 * Tiny accessible (?) helper tooltip showing a plain-Indonesian 1-sentence explanation
 * on hover, focus, or tap (works cleanly on both desktop and mobile).
 */
export default function HelpTooltip({ text, label = 'Penjelasan' }) {
  const [open, setOpen] = useState(false);
  const tipId = useId();
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <span
      ref={wrapRef}
      className="relative inline-flex items-center align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? tipId : undefined}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="w-4 h-4 rounded-full text-light-outline hover:text-[#12151C] inline-flex items-center justify-center cursor-pointer transition-colors"
      >
        <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      {open && (
        <span
          id={tipId}
          role="tooltip"
          className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 rounded-[12px] bg-[#141820] text-white border border-white/12 px-3 py-2 text-[11px] font-normal leading-relaxed shadow-xl pointer-events-none text-left whitespace-normal"
        >
          {text}
        </span>
      )}
    </span>
  );
}
