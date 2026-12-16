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
          greenDark: '#2e8562',
          gold: '#f3b958',
          goldDark: '#b3802c',
          slate: '#161b1e',
          card: '#262f34',
          cardDisabled: '#1c2226',
        }
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Text"',
          '"Inter"',
          "Helvetica Neue",
          "Arial",
          "sans-serif"
        ],
        display: [
          '"m6x11plus"',
          '"Jersey 10"',
          "monospace"
        ]
      },
    },
  },
  plugins: [],
}
