/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        mocha: {
          50: '#FAF6F2',
          100: '#F3EAE2',
          200: '#E5D3C3',
          300: '#D0B49F',
          400: '#B28867',
          500: '#8B5E3C', // Primary Mocha Brown
          600: '#7A5234',
          700: '#64422A',
          800: '#523623',
          900: '#432C1D',
          DEFAULT: '#8B5E3C'
        },
        platinum: {
          50: '#FAF9F8',
          100: '#F3F2F0',
          200: '#E5E4E2', // Primary Platinum Silver
          300: '#D4D2CE',
          400: '#BCB9B3',
          DEFAULT: '#E5E4E2'
        },
        lavender: {
          50: '#F9F8FF',
          100: '#F1EEFF',
          200: '#E5DDFF',
          300: '#DCD0FF', // Primary Pale Lavender
          400: '#C4B2FF',
          500: '#A98FFD',
          DEFAULT: '#DCD0FF'
        },
        charcoal: {
          DEFAULT: '#2D2926' // Main text
        },
        mutedGrey: {
          DEFAULT: '#625B57' // Secondary text
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif']
      }
    },
  },
  plugins: [],
}
