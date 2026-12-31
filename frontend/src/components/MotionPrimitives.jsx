import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

export const BENTO_SPRING = {
  type: 'spring',
  stiffness: 420,
  damping: 30,
};

export const NAV_SPRING = {
  type: 'spring',
  stiffness: 460,
  damping: 34,
};

/**
 * Apple Bento card with subtle lift (y: -3), spring physics, and border highlight on hover.
 * scrollScrub defaults to false on dense app screens to keep scrolling smooth on all laptops.
 */
export function BentoCard({
  children,
  className = '',
  variant = 'default',
  as = 'article',
  interactive = true,
  scrollScrub = false,
  style,
  onClick,
  ...rest
}) {
  const Component = motion[as] || motion.article;
  const baseClass =
    variant === 'hero'
      ? 'babari-hero-card rounded-[20px] text-white'
      : 'babari-bento rounded-[20px] transition-colors duration-150 hover:border-[#B8C0CC]';

  if (scrollScrub) {
    return (
      <ScrubbedBentoCard
        Component={Component}
        baseClass={baseClass}
        className={className}
        interactive={interactive}
        style={style}
        onClick={onClick}
        {...rest}
      >
        {children}
      </ScrubbedBentoCard>
    );
  }

  return (
    <Component
      whileHover={interactive ? { y: -3 } : undefined}
      transition={BENTO_SPRING}
      style={style}
      onClick={onClick}
      className={`${baseClass} ${className}`}
      {...rest}
    >
      {children}
    </Component>
  );
}

function ScrubbedBentoCard({
  Component,
  baseClass,
  className,
  interactive,
  style,
  onClick,
  children,
  ...rest
}) {
  const ref = useRef(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 0.98', 'start 0.70'],
  });
  const smooth = useSpring(scrollYProgress, {
    stiffness: 90,
    damping: 22,
    mass: 0.8,
  });
  const scrubOpacity = useTransform(smooth, [0, 1], [0.35, 1]);
  const scrubY = useTransform(smooth, [0, 1], [22, 0]);
  const scrubScale = useTransform(smooth, [0, 1], [0.975, 1]);

  const mergedStyle = prefersReduced
    ? style
    : {
        opacity: scrubOpacity,
        y: scrubY,
        scale: scrubScale,
        ...style,
      };

  return (
    <Component
      ref={ref}
      whileHover={interactive ? { y: -3 } : undefined}
      transition={BENTO_SPRING}
      style={mergedStyle}
      onClick={onClick}
      className={`${baseClass} ${className}`}
      {...rest}
    >
      {children}
    </Component>
  );
}

/**
 * Tactile button with subtle hover sheen, crisp press scale (0.96), and ripple/flash confirmation.
 */
export function TactileButton({
  children,
  className = '',
  type = 'button',
  onClick,
  disabled = false,
  confirmFlash = false,
  variant = 'primary',
  ...rest
}) {
  const [rippling, setRippling] = useState(false);

  const triggerFeedback = useCallback((e) => {
    if (disabled) return;
    setRippling(true);
    setTimeout(() => setRippling(false), 520);
    if (onClick) onClick(e);
  }, [disabled, onClick]);

  const variantClass =
    variant === 'primary'
      ? 'bg-gradient-to-r from-[#141820] to-[#2E3543] text-white shadow-md hover:shadow-lg'
      : variant === 'approve'
        ? 'babari-approve-gradient text-white shadow-md'
        : variant === 'secondary'
          ? 'bg-white border border-light-outline-variant text-midnight-navy hover:bg-light-surface-container-low'
          : variant === 'danger'
            ? 'bg-coral-bg/85 border border-coral-danger/35 text-coral-text hover:bg-coral-bg'
            : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-midnight-navy';

  return (
    <motion.button
      type={type}
      disabled={disabled}
      onClick={triggerFeedback}
      whileHover={disabled ? undefined : { y: -1 }}
      whileTap={disabled ? undefined : { scale: 0.96 }}
      transition={BENTO_SPRING}
      className={`babari-sheen relative inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-shadow duration-150 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${variantClass} ${className}`}
      {...rest}
    >
      <AnimatePresence>
        {(rippling || confirmFlash) && (
          <motion.span
            key="flash"
            initial={{ opacity: 0.55, scale: 0.88 }}
            animate={{ opacity: 0, scale: 1.12 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.48, ease: 'easeOut' }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-cyan-glow/75 bg-white/25"
          />
        )}
      </AnimatePresence>
      {children}
    </motion.button>
  );
}

/**
 * Shared layoutId active pill indicator for Top Navigation Bar & Left Icon Rail.
 */
export function NavPillIndicator({
  layoutId = 'nav-pill',
  className = 'bg-slate-ink rounded-full shadow-sm',
}) {
  return (
    <motion.span
      layoutId={layoutId}
      transition={NAV_SPRING}
      aria-hidden="true"
      className={`absolute inset-0 -z-0 ${className}`}
    />
  );
}

/**
 * Smoothly animated numeric display without layout shift (uses tabular-nums).
 */
export function AnimatedNumber({ value, formatter, className = '' }) {
  const [displayValue, setDisplayValue] = useState(Number(value || 0));

  useEffect(() => {
    const target = Number(value || 0);
    const start = displayValue;
    if (start === target) return;

    const duration = 380;
    const startTime = performance.now();
    let frameId = 0;

    const step = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(start + (target - start) * eased);
      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        setDisplayValue(target);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const text = formatter ? formatter(displayValue) : String(Math.round(displayValue));
  return <span className={`tabular-nums ${className}`}>{text}</span>;
}

const ToastContext = createContext({ showToast: () => {} });

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, tone = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 2800);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={BENTO_SPRING}
              className={`pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-full shadow-lg border backdrop-blur-xl text-sm font-medium ${
                toast.tone === 'error'
                  ? 'bg-coral-bg/95 border-coral-danger/40 text-coral-text'
                  : toast.tone === 'info'
                    ? 'bg-white/95 border-royal-blue/25 text-midnight-navy'
                    : 'bg-midnight-navy/95 border-white/15 text-white'
              }`}
            >
              {toast.tone === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0 text-coral-danger" aria-hidden="true" />
              ) : toast.tone === 'info' ? (
                <Info className="w-4 h-4 shrink-0 text-royal-blue" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-cyan-glow" aria-hidden="true" />
              )}
              <span>{toast.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
