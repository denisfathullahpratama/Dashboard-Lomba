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

  const variantClasses = {
    primary:
      'bg-[#111318] hover:bg-[#1E222B] text-white font-bold border border-[#111318] shadow-[0_6px_18px_-6px_rgba(17,19,24,0.38)]',
    lime:
      'bg-[#C8F558] hover:bg-[#bbea46] text-[#111318] font-bold border border-[#a8d832] shadow-[0_6px_18px_-6px_rgba(132,204,22,0.4)]',
    secondary:
      'bg-white hover:bg-[#F3F1EA] text-[#111318] font-semibold border border-[#DCD9CE] shadow-sm',
    emerald:
      'bg-emerald-600 hover:bg-emerald-700 text-white font-bold border border-emerald-700 shadow-[0_6px_18px_-6px_rgba(5,150,105,0.35)]',
    danger:
      'bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold border border-rose-200',
    ghost:
      'bg-transparent hover:bg-[#ECE9DF] text-[#525866] font-medium border border-transparent'
  };

  const sizeClasses = {
    sm: 'px-3 py-1.5 text-xs rounded-xl gap-1.5',
    md: 'px-4 py-2.5 text-xs sm:text-sm rounded-xl gap-2',
    lg: 'px-6 py-3 text-sm rounded-xl gap-2.5'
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
      whileHover={disabled ? undefined : { y: -1.5 }}
      whileTap={disabled ? undefined : { scale: 0.965, y: 0.5 }}
      transition={{ type: 'spring', stiffness: 460, damping: 26, mass: 0.6 }}
      className={`relative overflow-hidden inline-flex items-center justify-center select-none transition-colors duration-150 ${
        variantClasses[variant] || variantClasses.secondary
      } ${sizeClasses[size] || sizeClasses.md} ${
        disabled ? 'opacity-45 cursor-not-allowed shadow-none' : 'cursor-pointer'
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
                : 'bg-[#111318]/15'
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
