/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        poci: {
          brown: '#693D2A',
          'brown-dark': '#4E2C1E',
          'brown-light': '#87533C',
          orange: '#D98B48',
          'orange-dark': '#C07332',
          'orange-soft': '#FDF3E7',
          cream: '#F7F1E8',
          'cream-dark': '#EDE3D4',
          green: '#39845C',
          'green-soft': '#E7F4ED',
          red: '#D9534F',
          'red-soft': '#FDECEC',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 4px 20px -2px rgba(105, 61, 42, 0.06)',
        elevated: '0 16px 40px -8px rgba(105, 61, 42, 0.14)',
      },
    },
  },
  plugins: [],
};
