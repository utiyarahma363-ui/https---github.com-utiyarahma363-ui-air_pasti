/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        prussian: '#0B1F3A',
        muted: '#5b7c99',
        alabaster: '#F8FAFC',
        sand: '#F8FAFC',
        water: '#E0F7FA',
        aqua: {
          100: '#E0F7FA',
          400: '#22D3EE',
          500: '#00B8D9',
          600: '#0891B2'
        }
      },
      boxShadow: {
        panel: '0 12px 40px rgba(16, 42, 67, 0.08)'
      }
    }
  },
  plugins: []
};
