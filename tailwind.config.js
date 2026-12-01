/** @type {import('tailwindcss').Config} */
export default {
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
        ink: { DEFAULT: '#f5f5f7', hover: '#ffffff' },
        body: '#d2d2d7',
        subtle: '#a1a1a6',
        faint: '#98989d',
        ghost: '#8e8e93',
        canvas: '#1c1c1e',
        'on-accent': '#1c1c1e',
        surface: { DEFAULT: '#2c2c2e', soft: '#232325', strong: '#3a3a3c' },
        line: { DEFAULT: '#38383a', soft: '#2c2c2e', strong: '#48484a' },
        // Aksen: Sky Reflection (utama), Muted Olive (sukses), Honey Bronze dikalemkan (peringatan), Blaze Orange dikalemkan/terracotta (bahaya).
        emerald: { 50: '#272b28', 100: '#2f362f', 200: '#3e4a3b', 300: '#52654d', 400: '#8db580', 500: '#9dbf92', 600: '#8db580', 700: '#9bbe8f', 800: '#afcba6', 900: '#c4d9bd' },
        green: { 50: '#272b28', 100: '#2f362f', 200: '#3e4a3b', 300: '#52654d', 400: '#8db580', 500: '#9dbf92', 600: '#8db580', 700: '#9bbe8f', 800: '#afcba6', 900: '#c4d9bd' },
        amber: { 50: '#302b24', 100: '#3f3628', 200: '#594a30', 300: '#7e653b', 400: '#e8b45a', 500: '#ebbe71', 600: '#e8b45a', 700: '#ebbd6e', 800: '#efca8c', 900: '#f3d8a9' },
        orange: { 50: '#302b24', 100: '#3f3628', 200: '#594a30', 300: '#7e653b', 400: '#e8b45a', 500: '#ebbe71', 600: '#e8b45a', 700: '#ebbd6e', 800: '#efca8c', 900: '#f3d8a9' },
        yellow: { 50: '#272b28', 100: '#2f362f', 200: '#3e4a3b', 300: '#52654d', 400: '#8db580', 500: '#9dbf92', 600: '#8db580', 700: '#9bbe8f', 800: '#afcba6', 900: '#c4d9bd' },
        rose: { 50: '#302523', 100: '#3d2c26', 200: '#57382d', 300: '#7a4936', 400: '#e07a4f', 500: '#e48d68', 600: '#e07a4f', 700: '#e48a64', 800: '#e9a284', 900: '#efbaa3' },
        red: { 50: '#302523', 100: '#3d2c26', 200: '#57382d', 300: '#7a4936', 400: '#e07a4f', 500: '#e48d68', 600: '#e07a4f', 700: '#e48a64', 800: '#e9a284', 900: '#efbaa3' },
        teal: { 50: '#272c2c', 100: '#2f3736', 200: '#3d4b49', 300: '#516762', 400: '#8ab8ac', 500: '#9ac2b8', 600: '#8ab8ac', 700: '#98c1b6', 800: '#adcdc5', 900: '#c2dad4' },
        cyan: { 50: '#272c2c', 100: '#2f3736', 200: '#3d4b49', 300: '#516762', 400: '#8ab8ac', 500: '#9ac2b8', 600: '#8ab8ac', 700: '#98c1b6', 800: '#adcdc5', 900: '#c2dad4' },
        indigo: { 50: '#302b24', 100: '#3f3628', 200: '#594a30', 300: '#7e653b', 400: '#e8b45a', 500: '#ebbe71', 600: '#e8b45a', 700: '#ebbd6e', 800: '#efca8c', 900: '#f3d8a9' },
        blue: { 50: '#272c31', 100: '#2e373e', 200: '#3c4c56', 300: '#4f6877', 400: '#86bbd8', 500: '#97c5dd', 600: '#86bbd8', 700: '#95c3dd', 800: '#aacfe4', 900: '#c0dceb' },
        sky: { 50: '#272c31', 100: '#2e373e', 200: '#3c4c56', 300: '#4f6877', 400: '#86bbd8', 500: '#97c5dd', 600: '#86bbd8', 700: '#95c3dd', 800: '#aacfe4', 900: '#c0dceb' },
        purple: { 50: '#302b24', 100: '#3f3628', 200: '#594a30', 300: '#7e653b', 400: '#e8b45a', 500: '#ebbe71', 600: '#e8b45a', 700: '#ebbd6e', 800: '#efca8c', 900: '#f3d8a9' },
        violet: { 50: '#302b24', 100: '#3f3628', 200: '#594a30', 300: '#7e653b', 400: '#e8b45a', 500: '#ebbe71', 600: '#e8b45a', 700: '#ebbd6e', 800: '#efca8c', 900: '#f3d8a9' },
        slate: { 50: '#27272a', 100: '#2f2f32', 200: '#3e3e41', 300: '#535356', 400: '#8e8e93', 500: '#9e9ea2', 600: '#8e8e93', 700: '#9c9ca0', 800: '#b0b0b3', 900: '#c4c4c7' },
        gray: { 50: '#27272a', 100: '#2f2f32', 200: '#3e3e41', 300: '#535356', 400: '#8e8e93', 500: '#9e9ea2', 600: '#8e8e93', 700: '#9c9ca0', 800: '#b0b0b3', 900: '#c4c4c7' },
        accent: { 50: '#272c31', 100: '#2e373e', 200: '#3c4c56', 300: '#4f6877', 400: '#86bbd8', 500: '#97c5dd', 600: '#86bbd8', 700: '#95c3dd', 800: '#aacfe4', 900: '#c0dceb' },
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
        DEFAULT: '0 2px 8px 0 rgba(0, 0, 0, 0.3)',
        md: '0 4px 16px 0 rgba(0, 0, 0, 0.35)',
        lg: '0 16px 48px -8px rgba(0, 0, 0, 0.6)',
        xl: '0 16px 48px -8px rgba(0, 0, 0, 0.6)',
        '2xl': '0 24px 60px -8px rgba(0, 0, 0, 0.7)'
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
