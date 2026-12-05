/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: { 950: '#071a11', 900: '#0d2a1c', 800: '#143a28', 700: '#1c4d36', 600: '#256446', 500: '#2f7d58', 100: '#dcebe1', 50: '#eef6f0' },
        momo: { 600: '#d9590b', 500: '#f2711c', 400: '#ff8c3d', 300: '#ffb07a', 100: '#ffe8d6', 50: '#fff4ea' },
        cream: { 50: '#fffdf9', 100: '#fbf6ee', 200: '#f4ebdc', 300: '#e9dcc5' },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['Fraunces', 'Georgia', 'serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(13,42,28,.04), 0 8px 24px -12px rgba(13,42,28,.12)',
        lift: '0 18px 40px -18px rgba(13,42,28,.35)',
      },
    },
  },
  plugins: [],
}
