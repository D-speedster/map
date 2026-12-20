const color = name => `rgb(var(--${name}) / <alpha-value>)`;
const shades = (name, levels) => Object.fromEntries(levels.map(level => [level, color(name + '-' + level)]));

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: shades('brand', [50, 100, 200, 300, 400, 500, 600, 700, 800, 900]),
        plum: shades('plum', [400, 600, 900]),
        line: color('line'),
      },
      fontFamily: {
        vazir: ['Vazirmatn', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
