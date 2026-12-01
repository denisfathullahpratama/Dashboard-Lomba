/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['"Bricolage Grotesque"', '"Plus Jakarta Sans"', 'sans-serif'],
        metric: ['"Space Grotesk"', '"Plus Jakarta Sans"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace']
      },
      colors: {
        obsidian: {
          950: '#090A0D',
          900: '#101217',
          850: '#151820',
          800: '#1B1F29',
          700: '#252B38'
        },
        signal: {
          lime: '#C8F558',
          amber: '#F59E0B',
          coral: '#FB7185',
          cobalt: '#3B82F6',
          mint: '#34D399'
        },
        paper: '#F4EFE6'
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
