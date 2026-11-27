/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        prussian: '#102a43',
        muted: '#5b7c99',
        alabaster: '#f6f5f0',
        water: '#d8e8ee'
      },
      boxShadow: {
        panel: '0 12px 40px rgba(16, 42, 67, 0.08)'
      }
    }
  },
  plugins: []
};
