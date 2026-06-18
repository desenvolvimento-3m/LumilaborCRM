/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Base surfaces (almost-black, layered)
        base: '#0a0a0b',
        surface: {
          DEFAULT: '#121214',
          raised: '#18181b',
          hover: '#1e1e22',
        },
        line: {
          DEFAULT: '#26262b',
          soft: '#1d1d21',
        },
        // WhatsApp-ish green accent
        accent: {
          DEFAULT: '#22c55e',
          hover: '#16a34a',
          soft: 'rgba(34,197,94,0.12)',
          ring: 'rgba(34,197,94,0.35)',
        },
        ink: {
          DEFAULT: '#fafafa',
          muted: '#a1a1aa',
          faint: '#71717a',
          ghost: '#52525b',
        },
        // status palette
        status: {
          pending: '#eab308',
          sending: '#3b82f6',
          sent: '#22c55e',
          failed: '#ef4444',
          cancelled: '#71717a',
        },
      },
      fontFamily: {
        sans: ['Geist', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['Geist Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 0 0 rgba(255,255,255,0.02) inset, 0 1px 2px 0 rgba(0,0,0,0.4)',
        pop: '0 16px 48px -12px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.04)',
        glow: '0 0 0 1px rgba(34,197,94,0.35), 0 4px 24px -4px rgba(34,197,94,0.25)',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'scale(0.97)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        'slide-in': {
          '0%': { opacity: '0', transform: 'translateX(12px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        pulse_soft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.5' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.25s ease-out both',
        'scale-in': 'scale-in 0.16s ease-out both',
        'slide-in': 'slide-in 0.22s ease-out both',
        'pulse-soft': 'pulse_soft 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
