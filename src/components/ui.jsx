import React, { useEffect, useId, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Moon, Sun, X } from 'lucide-react';
import { createPortal } from 'react-dom';

/**
 * Komponen dasar gaya Apple: header halaman besar, section berjudul,
 * panel grouped (tanpa garis tepi, seperti Settings di iOS), dan baris formulir.
 */

export function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
      <div className="max-w-2xl min-w-0">
        {eyebrow && <p className="text-sm font-semibold text-accent-700">{eyebrow}</p>}
        <h1 className="mt-1 font-display text-[34px] sm:text-[48px] font-semibold leading-[1.05] text-ink">
          {title}
        </h1>
        {subtitle && <p className="mt-3 text-[17px] leading-[1.47] text-subtle">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </header>
  );
}

export function Section({ title, description, action, children, className = '', id }) {
  return (
    <section aria-labelledby={id} className={`space-y-3 ${className}`}>
      {(title || action) && (
        <div className="flex flex-wrap items-end justify-between gap-3 px-1">
          <div className="min-w-0">
            {title && (
              <h2 id={id} className="font-display text-xl font-semibold text-ink">
                {title}
              </h2>
            )}
            {description && <p className="mt-1 text-sm text-faint">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Panel({ children, className = '', as: Tag = 'div' }) {
  return <Tag className={`bg-canvas rounded-2xl ${className}`}>{children}</Tag>;
}

/** Baris label + input ala formulir iOS. */
export function FieldRow({ label, children, htmlFor }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 px-4 py-2.5 sm:py-0 sm:min-h-[52px] focus-within:bg-surface-soft transition-colors">
      <label htmlFor={htmlFor} className="sm:w-40 shrink-0 text-sm text-subtle">
        {label}
      </label>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}

export const fieldInputClass =
  'w-full bg-transparent py-1 sm:py-3 text-[15px] text-ink placeholder:text-ghost outline-none';

/** Input kotak untuk formulir di luar grouped list. */
export const boxInputClass =
  'w-full min-h-[44px] px-4 rounded-xl bg-surface border border-transparent text-[15px] text-ink placeholder:text-ghost outline-none focus:border-accent-400 focus:ring-2 focus:ring-accent-100 transition';

export function Avatar({ name, className = '', size = 'w-10 h-10 text-sm' }) {
  return (
    <span
      aria-hidden="true"
      className={`${size} rounded-full border flex items-center justify-center font-semibold shrink-0 ${className}`}
    >
      {name?.[0]?.toUpperCase()}
    </span>
  );
}

export function StatusDot({ tone = 'neutral' }) {
  const map = {
    ok: 'bg-emerald-400',
    warn: 'bg-amber-400',
    danger: 'bg-rose-400',
    info: 'bg-accent-400',
    neutral: 'bg-ghost'
  };
  return <span aria-hidden="true" className={`w-2 h-2 rounded-full shrink-0 ${map[tone] || map.neutral}`} />;
}

const DIALOG_WIDTH = { sm: 'sm:max-w-md', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' };

function useEscape(open, onClose) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
}

/**
 * Dialog ala Apple: panel di tengah pada desktop, sheet dari bawah pada HP.
 * `footer` berisi tombol aksi; isi panjang bisa di-scroll.
 */
export function Dialog({ open, onClose, title, description, children, footer, size = 'md', as = 'div', onSubmit }) {
  useEscape(open, onClose);
  const titleId = useId();
  const Body = as;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-6"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${DIALOG_WIDTH[size] || DIALOG_WIDTH.md} bg-canvas rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden`}
          >
            <Body onSubmit={onSubmit} className="flex flex-col min-h-0 flex-1">
              <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 shrink-0">
                <div className="min-w-0">
                  <h2 id={titleId} className="font-display text-xl font-semibold text-ink">
                    {title}
                  </h2>
                  {description && <p className="mt-1 text-sm text-subtle leading-relaxed">{description}</p>}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface text-subtle hover:text-ink shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="px-6 pb-6 overflow-y-auto min-h-0 flex-1">{children}</div>
              {footer && (
                <div className="px-6 py-4 border-t border-line/70 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
                  {footer}
                </div>
              )}
            </Body>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

/** Konfirmasi kecil ala iOS: judul, pesan, dua tombol. */
export function AlertDialog({ open, onCancel, onConfirm, title, message, confirmLabel = 'Hapus', destructive = true }) {
  useEscape(open, onCancel);
  const titleId = useId();
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onCancel}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-center justify-center p-6"
        >
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ opacity: 0, scale: 1.06 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[300px] rounded-2xl bg-surface/95 backdrop-blur-xl shadow-2xl overflow-hidden text-center"
          >
            <div className="px-5 pt-5 pb-4">
              <h2 id={titleId} className="text-[17px] font-semibold text-ink">
                {title}
              </h2>
              {message && <p className="mt-1.5 text-[13px] leading-snug text-subtle">{message}</p>}
            </div>
            <div className="grid grid-cols-2 border-t border-line-strong/70">
              <button
                type="button"
                onClick={onCancel}
                className="min-h-[48px] text-[17px] text-accent-700 hover:bg-surface-strong border-r border-line-strong/70"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className={`min-h-[48px] text-[17px] font-semibold hover:bg-surface-strong ${
                  destructive ? 'text-rose-700' : 'text-accent-700'
                }`}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

const THEME_KEY = 'markas-theme';

function readTheme() {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

/** Tombol ganti mode terang/gelap. Pilihan disimpan di browser. */
export function ThemeToggle({ className = '' }) {
  const [theme, setTheme] = useState(readTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f5f5f7' : '#000000');
  }, [theme]);

  const toggle = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* penyimpanan browser diblokir: tema tetap berganti untuk sesi ini */
    }
    setTheme(next);
  };

  const isLight = theme === 'light';
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isLight ? 'Ganti ke mode gelap' : 'Ganti ke mode terang'}
      title={isLight ? 'Mode gelap' : 'Mode terang'}
      className={`relative inline-flex items-center justify-center w-9 h-9 rounded-full text-subtle hover:text-ink hover:bg-surface transition-colors ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          initial={{ opacity: 0, rotate: -60, scale: 0.6 }}
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={{ opacity: 0, rotate: 60, scale: 0.6 }}
          transition={{ duration: 0.2 }}
          className="inline-flex"
        >
          {isLight ? <Moon className="w-[18px] h-[18px]" /> : <Sun className="w-[18px] h-[18px]" />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
