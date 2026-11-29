/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        boutique: {
          50: '#FDF8F6',
          100: '#F2E8E5',
          200: '#EADDD7',
          300: '#E0AEA4',
          400: '#D38B7C',
          500: '#C06B58', // Warm Terracotta / Boutique Rose
          600: '#A45341',
          700: '#833F31',
          800: '#673126',
          900: '#4E241C',
        },
        ethiopia: {
          telebirr: '#0072CE',
          telebirrLight: '#E8F2FA',
          cbe: '#6F2C91',
          cbeLight: '#F3EAF8',
          cash: '#15803D',
          cashLight: '#DCFCE7',
          credit: '#B45309',
          creditLight: '#FEF3C7'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        'soft': '0 4px 20px -2px rgba(192, 107, 88, 0.08), 0 2px 6px -1px rgba(0, 0, 0, 0.04)',
        'float': '0 10px 30px -5px rgba(0, 0, 0, 0.15), 0 4px 10px -2px rgba(0, 0, 0, 0.06)',
        'glow': '0 0 15px rgba(192, 107, 88, 0.3)',
      }
    },
  },
  plugins: [],
}
