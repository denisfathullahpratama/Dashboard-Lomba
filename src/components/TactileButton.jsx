import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

/**
 * TactileButton: Tombol Light Mode dengan efek spring-press, micro-lift saat hover,
 * serta efek ripple radial/shine sweep saat ditekan.
 */
export function TactileButton({
  children,
  variant = 'secondary', // 'primary' | 'lime' | 'secondary' | 'emerald' | 'danger' | 'ghost'
  size = 'md', // 'sm' | 'md' | 'lg'
  className = '',
  disabled = false,
  onClick,
  type = 'button',
  title,
  ...rest
}) {
  const [ripples, setRipples] = useState([]);

  // Tombol ala Apple: kapsul, satu aksen biru, tanpa bayangan.
  const variantClasses = {
    primary:
      'bg-accent-600 hover:bg-accent-500 text-on-accent font-normal border border-transparent',
    lime:
      'bg-accent-50 hover:bg-accent-100 text-accent-700 font-normal border border-transparent',
    secondary:
      'bg-canvas hover:bg-surface text-accent-700 font-normal border border-accent-600/70',
    emerald:
      'bg-emerald-600 hover:bg-emerald-500 text-on-accent font-normal border border-transparent',
    danger:
      'bg-canvas hover:bg-rose-50 text-rose-700 font-normal border border-rose-200',
    ghost:
      'bg-transparent hover:bg-surface-strong text-subtle font-normal border border-transparent'
  };

  const sizeClasses = {
    sm: 'min-h-[40px] sm:min-h-[32px] px-3.5 text-xs rounded-full gap-1.5',
    md: 'min-h-[44px] sm:min-h-[40px] px-4 text-sm rounded-full gap-2',
    lg: 'min-h-[48px] sm:min-h-[44px] px-5 text-[15px] rounded-full gap-2'
  };

  const handleClick = (e) => {
    if (disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const id = Date.now() + Math.random();
    setRipples((prev) => [...prev.slice(-2), { id, x, y }]);
    setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 520);
    onClick?.(e);
  };

  return (
    <motion.button
      type={type}
      title={title}
      disabled={disabled}
      onClick={handleClick}
      whileTap={disabled ? undefined : { scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 460, damping: 26, mass: 0.6 }}
      className={`relative overflow-hidden inline-flex items-center justify-center select-none transition-colors duration-150 ${
        variantClasses[variant] || variantClasses.secondary
      } ${sizeClasses[size] || sizeClasses.md} ${
        disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
      } ${className}`}
      {...rest}
    >
      <AnimatePresence>
        {ripples.map((r) => (
          <motion.span
            key={r.id}
            initial={{ scale: 0, opacity: 0.35 }}
            animate={{ scale: 4.2, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            style={{
              left: r.x,
              top: r.y,
              width: 36,
              height: 36,
              marginLeft: -18,
              marginTop: -18
            }}
            className={`absolute rounded-full pointer-events-none ${
              variant === 'primary' || variant === 'emerald'
                ? 'bg-white/30'
                : 'bg-black/20'
            }`}
          />
        ))}
      </AnimatePresence>

      <span className="relative z-10 inline-flex items-center justify-center gap-inherit">
        {children}
      </span>
    </motion.button>
  );
}
