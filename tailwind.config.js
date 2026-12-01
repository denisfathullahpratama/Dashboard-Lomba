/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['selector', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      // Gaya terinspirasi Apple (mode gelap): latar hitam, kartu abu gelap, warna sistem Apple.
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', 'Inter', '"Segoe UI"', 'sans-serif'],
        display: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', 'Inter', '"Segoe UI"', 'sans-serif'],
        metric: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', 'Inter', '"Segoe UI"', 'sans-serif'],
        // Data (NIM, tanggal, angka) pakai font sistem + angka tabular, kode pakai font-code.
        mono: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', 'Inter', '"Segoe UI"', 'sans-serif'],
        code: ['"SF Mono"', '"JetBrains Mono"', 'ui-monospace', 'monospace']
      },
      fontWeight: {
        medium: '500',
        semibold: '600',
        bold: '600',
        extrabold: '700'
      },
      colors: {
        page: 'rgb(var(--c-page) / <alpha-value>)',
        canvas: 'rgb(var(--c-canvas) / <alpha-value>)',
        'on-accent': 'rgb(var(--c-on-accent) / <alpha-value>)',
        ink: { DEFAULT: 'rgb(var(--c-ink) / <alpha-value>)', hover: 'rgb(var(--c-ink-hover) / <alpha-value>)' },
        body: 'rgb(var(--c-body) / <alpha-value>)',
        subtle: 'rgb(var(--c-subtle) / <alpha-value>)',
        faint: 'rgb(var(--c-faint) / <alpha-value>)',
        ghost: 'rgb(var(--c-ghost) / <alpha-value>)',
        surface: { DEFAULT: 'rgb(var(--c-surface) / <alpha-value>)', soft: 'rgb(var(--c-surface-soft) / <alpha-value>)', strong: 'rgb(var(--c-surface-strong) / <alpha-value>)' },
        line: { DEFAULT: 'rgb(var(--c-line) / <alpha-value>)', soft: 'rgb(var(--c-line-soft) / <alpha-value>)', strong: 'rgb(var(--c-line-strong) / <alpha-value>)' },
        // Aksen: Sky Reflection (utama), Muted Olive (sukses), Honey (peringatan), Terracotta (bahaya).
        // Nilai per tema ada di src/index.css (:root dan :root[data-theme="light"]).
        accent: { 50: 'rgb(var(--c-accent-50) / <alpha-value>)', 100: 'rgb(var(--c-accent-100) / <alpha-value>)', 200: 'rgb(var(--c-accent-200) / <alpha-value>)', 300: 'rgb(var(--c-accent-300) / <alpha-value>)', 400: 'rgb(var(--c-accent-400) / <alpha-value>)', 500: 'rgb(var(--c-accent-500) / <alpha-value>)', 600: 'rgb(var(--c-accent-600) / <alpha-value>)', 700: 'rgb(var(--c-accent-700) / <alpha-value>)', 800: 'rgb(var(--c-accent-800) / <alpha-value>)', 900: 'rgb(var(--c-accent-900) / <alpha-value>)' },
        blue: { 50: 'rgb(var(--c-accent-50) / <alpha-value>)', 100: 'rgb(var(--c-accent-100) / <alpha-value>)', 200: 'rgb(var(--c-accent-200) / <alpha-value>)', 300: 'rgb(var(--c-accent-300) / <alpha-value>)', 400: 'rgb(var(--c-accent-400) / <alpha-value>)', 500: 'rgb(var(--c-accent-500) / <alpha-value>)', 600: 'rgb(var(--c-accent-600) / <alpha-value>)', 700: 'rgb(var(--c-accent-700) / <alpha-value>)', 800: 'rgb(var(--c-accent-800) / <alpha-value>)', 900: 'rgb(var(--c-accent-900) / <alpha-value>)' },
        sky: { 50: 'rgb(var(--c-accent-50) / <alpha-value>)', 100: 'rgb(var(--c-accent-100) / <alpha-value>)', 200: 'rgb(var(--c-accent-200) / <alpha-value>)', 300: 'rgb(var(--c-accent-300) / <alpha-value>)', 400: 'rgb(var(--c-accent-400) / <alpha-value>)', 500: 'rgb(var(--c-accent-500) / <alpha-value>)', 600: 'rgb(var(--c-accent-600) / <alpha-value>)', 700: 'rgb(var(--c-accent-700) / <alpha-value>)', 800: 'rgb(var(--c-accent-800) / <alpha-value>)', 900: 'rgb(var(--c-accent-900) / <alpha-value>)' },
        emerald: { 50: 'rgb(var(--c-success-50) / <alpha-value>)', 100: 'rgb(var(--c-success-100) / <alpha-value>)', 200: 'rgb(var(--c-success-200) / <alpha-value>)', 300: 'rgb(var(--c-success-300) / <alpha-value>)', 400: 'rgb(var(--c-success-400) / <alpha-value>)', 500: 'rgb(var(--c-success-500) / <alpha-value>)', 600: 'rgb(var(--c-success-600) / <alpha-value>)', 700: 'rgb(var(--c-success-700) / <alpha-value>)', 800: 'rgb(var(--c-success-800) / <alpha-value>)', 900: 'rgb(var(--c-success-900) / <alpha-value>)' },
        green: { 50: 'rgb(var(--c-success-50) / <alpha-value>)', 100: 'rgb(var(--c-success-100) / <alpha-value>)', 200: 'rgb(var(--c-success-200) / <alpha-value>)', 300: 'rgb(var(--c-success-300) / <alpha-value>)', 400: 'rgb(var(--c-success-400) / <alpha-value>)', 500: 'rgb(var(--c-success-500) / <alpha-value>)', 600: 'rgb(var(--c-success-600) / <alpha-value>)', 700: 'rgb(var(--c-success-700) / <alpha-value>)', 800: 'rgb(var(--c-success-800) / <alpha-value>)', 900: 'rgb(var(--c-success-900) / <alpha-value>)' },
        yellow: { 50: 'rgb(var(--c-success-50) / <alpha-value>)', 100: 'rgb(var(--c-success-100) / <alpha-value>)', 200: 'rgb(var(--c-success-200) / <alpha-value>)', 300: 'rgb(var(--c-success-300) / <alpha-value>)', 400: 'rgb(var(--c-success-400) / <alpha-value>)', 500: 'rgb(var(--c-success-500) / <alpha-value>)', 600: 'rgb(var(--c-success-600) / <alpha-value>)', 700: 'rgb(var(--c-success-700) / <alpha-value>)', 800: 'rgb(var(--c-success-800) / <alpha-value>)', 900: 'rgb(var(--c-success-900) / <alpha-value>)' },
        amber: { 50: 'rgb(var(--c-warn-50) / <alpha-value>)', 100: 'rgb(var(--c-warn-100) / <alpha-value>)', 200: 'rgb(var(--c-warn-200) / <alpha-value>)', 300: 'rgb(var(--c-warn-300) / <alpha-value>)', 400: 'rgb(var(--c-warn-400) / <alpha-value>)', 500: 'rgb(var(--c-warn-500) / <alpha-value>)', 600: 'rgb(var(--c-warn-600) / <alpha-value>)', 700: 'rgb(var(--c-warn-700) / <alpha-value>)', 800: 'rgb(var(--c-warn-800) / <alpha-value>)', 900: 'rgb(var(--c-warn-900) / <alpha-value>)' },
        orange: { 50: 'rgb(var(--c-warn-50) / <alpha-value>)', 100: 'rgb(var(--c-warn-100) / <alpha-value>)', 200: 'rgb(var(--c-warn-200) / <alpha-value>)', 300: 'rgb(var(--c-warn-300) / <alpha-value>)', 400: 'rgb(var(--c-warn-400) / <alpha-value>)', 500: 'rgb(var(--c-warn-500) / <alpha-value>)', 600: 'rgb(var(--c-warn-600) / <alpha-value>)', 700: 'rgb(var(--c-warn-700) / <alpha-value>)', 800: 'rgb(var(--c-warn-800) / <alpha-value>)', 900: 'rgb(var(--c-warn-900) / <alpha-value>)' },
        violet: { 50: 'rgb(var(--c-warn-50) / <alpha-value>)', 100: 'rgb(var(--c-warn-100) / <alpha-value>)', 200: 'rgb(var(--c-warn-200) / <alpha-value>)', 300: 'rgb(var(--c-warn-300) / <alpha-value>)', 400: 'rgb(var(--c-warn-400) / <alpha-value>)', 500: 'rgb(var(--c-warn-500) / <alpha-value>)', 600: 'rgb(var(--c-warn-600) / <alpha-value>)', 700: 'rgb(var(--c-warn-700) / <alpha-value>)', 800: 'rgb(var(--c-warn-800) / <alpha-value>)', 900: 'rgb(var(--c-warn-900) / <alpha-value>)' },
        purple: { 50: 'rgb(var(--c-warn-50) / <alpha-value>)', 100: 'rgb(var(--c-warn-100) / <alpha-value>)', 200: 'rgb(var(--c-warn-200) / <alpha-value>)', 300: 'rgb(var(--c-warn-300) / <alpha-value>)', 400: 'rgb(var(--c-warn-400) / <alpha-value>)', 500: 'rgb(var(--c-warn-500) / <alpha-value>)', 600: 'rgb(var(--c-warn-600) / <alpha-value>)', 700: 'rgb(var(--c-warn-700) / <alpha-value>)', 800: 'rgb(var(--c-warn-800) / <alpha-value>)', 900: 'rgb(var(--c-warn-900) / <alpha-value>)' },
        indigo: { 50: 'rgb(var(--c-warn-50) / <alpha-value>)', 100: 'rgb(var(--c-warn-100) / <alpha-value>)', 200: 'rgb(var(--c-warn-200) / <alpha-value>)', 300: 'rgb(var(--c-warn-300) / <alpha-value>)', 400: 'rgb(var(--c-warn-400) / <alpha-value>)', 500: 'rgb(var(--c-warn-500) / <alpha-value>)', 600: 'rgb(var(--c-warn-600) / <alpha-value>)', 700: 'rgb(var(--c-warn-700) / <alpha-value>)', 800: 'rgb(var(--c-warn-800) / <alpha-value>)', 900: 'rgb(var(--c-warn-900) / <alpha-value>)' },
        rose: { 50: 'rgb(var(--c-danger-50) / <alpha-value>)', 100: 'rgb(var(--c-danger-100) / <alpha-value>)', 200: 'rgb(var(--c-danger-200) / <alpha-value>)', 300: 'rgb(var(--c-danger-300) / <alpha-value>)', 400: 'rgb(var(--c-danger-400) / <alpha-value>)', 500: 'rgb(var(--c-danger-500) / <alpha-value>)', 600: 'rgb(var(--c-danger-600) / <alpha-value>)', 700: 'rgb(var(--c-danger-700) / <alpha-value>)', 800: 'rgb(var(--c-danger-800) / <alpha-value>)', 900: 'rgb(var(--c-danger-900) / <alpha-value>)' },
        red: { 50: 'rgb(var(--c-danger-50) / <alpha-value>)', 100: 'rgb(var(--c-danger-100) / <alpha-value>)', 200: 'rgb(var(--c-danger-200) / <alpha-value>)', 300: 'rgb(var(--c-danger-300) / <alpha-value>)', 400: 'rgb(var(--c-danger-400) / <alpha-value>)', 500: 'rgb(var(--c-danger-500) / <alpha-value>)', 600: 'rgb(var(--c-danger-600) / <alpha-value>)', 700: 'rgb(var(--c-danger-700) / <alpha-value>)', 800: 'rgb(var(--c-danger-800) / <alpha-value>)', 900: 'rgb(var(--c-danger-900) / <alpha-value>)' },
        teal: { 50: 'rgb(var(--c-mist-50) / <alpha-value>)', 100: 'rgb(var(--c-mist-100) / <alpha-value>)', 200: 'rgb(var(--c-mist-200) / <alpha-value>)', 300: 'rgb(var(--c-mist-300) / <alpha-value>)', 400: 'rgb(var(--c-mist-400) / <alpha-value>)', 500: 'rgb(var(--c-mist-500) / <alpha-value>)', 600: 'rgb(var(--c-mist-600) / <alpha-value>)', 700: 'rgb(var(--c-mist-700) / <alpha-value>)', 800: 'rgb(var(--c-mist-800) / <alpha-value>)', 900: 'rgb(var(--c-mist-900) / <alpha-value>)' },
        cyan: { 50: 'rgb(var(--c-mist-50) / <alpha-value>)', 100: 'rgb(var(--c-mist-100) / <alpha-value>)', 200: 'rgb(var(--c-mist-200) / <alpha-value>)', 300: 'rgb(var(--c-mist-300) / <alpha-value>)', 400: 'rgb(var(--c-mist-400) / <alpha-value>)', 500: 'rgb(var(--c-mist-500) / <alpha-value>)', 600: 'rgb(var(--c-mist-600) / <alpha-value>)', 700: 'rgb(var(--c-mist-700) / <alpha-value>)', 800: 'rgb(var(--c-mist-800) / <alpha-value>)', 900: 'rgb(var(--c-mist-900) / <alpha-value>)' },
        slate: { 50: 'rgb(var(--c-neutral-50) / <alpha-value>)', 100: 'rgb(var(--c-neutral-100) / <alpha-value>)', 200: 'rgb(var(--c-neutral-200) / <alpha-value>)', 300: 'rgb(var(--c-neutral-300) / <alpha-value>)', 400: 'rgb(var(--c-neutral-400) / <alpha-value>)', 500: 'rgb(var(--c-neutral-500) / <alpha-value>)', 600: 'rgb(var(--c-neutral-600) / <alpha-value>)', 700: 'rgb(var(--c-neutral-700) / <alpha-value>)', 800: 'rgb(var(--c-neutral-800) / <alpha-value>)', 900: 'rgb(var(--c-neutral-900) / <alpha-value>)' },
        gray: { 50: 'rgb(var(--c-neutral-50) / <alpha-value>)', 100: 'rgb(var(--c-neutral-100) / <alpha-value>)', 200: 'rgb(var(--c-neutral-200) / <alpha-value>)', 300: 'rgb(var(--c-neutral-300) / <alpha-value>)', 400: 'rgb(var(--c-neutral-400) / <alpha-value>)', 500: 'rgb(var(--c-neutral-500) / <alpha-value>)', 600: 'rgb(var(--c-neutral-600) / <alpha-value>)', 700: 'rgb(var(--c-neutral-700) / <alpha-value>)', 800: 'rgb(var(--c-neutral-800) / <alpha-value>)', 900: 'rgb(var(--c-neutral-900) / <alpha-value>)' },
      },
      borderRadius: {
        md: '6px',
        lg: '8px',
        xl: '12px',
        '2xl': '18px',
        '3xl': '22px'
      },
      boxShadow: {
        sm: '0 0 0 0 transparent',
        DEFAULT: 'var(--shadow)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
        xl: 'var(--shadow-lg)',
        '2xl': 'var(--shadow-2xl)'
      },
      keyframes: {
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' }
        },
        radarSpin: {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' }
        },
        pulseRing: {
          '0%': { transform: 'scale(0.85)', opacity: '0.7' },
          '70%': { transform: 'scale(1.45)', opacity: '0' },
          '100%': { transform: 'scale(1.45)', opacity: '0' }
        }
      },
      animation: {
        shimmer: 'shimmer 2.2s infinite',
        radarSpin: 'radarSpin 6s linear infinite',
        pulseRing: 'pulseRing 2.2s cubic-bezier(0.24, 0, 0.38, 1) infinite'
      }
    }
  },
  plugins: []
};
