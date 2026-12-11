/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: require('./theme-palette').colors,
      // React Native picks a font by exact family name, so each Poppins weight is its own class.
      // (font-bold alone will not switch weight for a custom font.)
      fontFamily: {
        poppins: ['Poppins_400Regular'],
        'poppins-medium': ['Poppins_500Medium'],
        'poppins-semibold': ['Poppins_600SemiBold'],
        'poppins-bold': ['Poppins_700Bold'],
        receipt: ['monospace'],
      },
    },
  },
  plugins: [],
};
