/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        balatro: {
          red: '#fe5f55',
          redDark: '#b83b33',
          blue: '#009dff',
          blueDark: '#006bb3',
          green: '#4bc292',
          greenDark: '#2b825e',
          orange: '#fda200',
          orangeDark: '#b57200',
          gold: '#f3b958',
          goldDark: '#a67622',
          purple: '#8867a5',
          purpleDark: '#573e6e',
          voucher: '#cb724c',
          sidebar: '#2c3537',
          well: '#252d2f',
          stage: '#374244',
          toolbar: '#313b3d',
          card: '#46585c',
          cardHover: '#4f6367',
          cardDisabled: '#303a3c',
        }
      },
      fontFamily: {
        sans: [
          '"m6x11plus"',
          'monospace',
        ],
        mono: [
          '"m6x11plus"',
          'monospace',
        ],
        display: [
          '"m6x11plus"',
          'monospace',
        ],
      },
    },
  },
  plugins: [],
}
