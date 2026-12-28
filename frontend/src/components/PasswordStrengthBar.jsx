import React from 'react';

export function evaluatePasswordStrength(password = '') {
  if (!password) {
    return { score: 0, label: '', color: 'bg-[#E5E7EB]', text: 'text-light-outline' };
  }
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) {
    return { score: 1, label: 'Lemah', color: 'bg-coral-danger', text: 'text-coral-text' };
  }
  if (score === 2) {
    return { score: 2, label: 'Cukup', color: 'bg-amber-warn', text: 'text-amber-text' };
  }
  if (score === 3) {
    return { score: 3, label: 'Bagus', color: 'bg-[#374151]', text: 'text-[#1F242E]' };
  }
  return { score: 4, label: 'Kuat', color: 'bg-emerald-safe', text: 'text-emerald-text' };
}

export default function PasswordStrengthBar({ password = '' }) {
  const { score, label, color, text } = evaluatePasswordStrength(password);

  return (
    <div className="flex items-center gap-2 min-h-[16px]" aria-live="polite">
      <div className="flex-1 grid grid-cols-4 gap-1">
        {[1, 2, 3, 4].map((lvl) => (
          <div
            key={lvl}
            className={`h-1 rounded-full transition-colors duration-200 ${
              score >= lvl ? color : 'bg-[#E5E7EB]'
            }`}
          />
        ))}
      </div>
      <span className={`text-[10.5px] font-semibold w-11 text-right shrink-0 ${text}`}>
        {label || '\u00A0'}
      </span>
    </div>
  );
}
