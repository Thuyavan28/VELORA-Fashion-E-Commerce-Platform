module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: require('./theme/palette.json'),
      fontFamily: { outfit: ['Outfit_800ExtraBold'], inter: ['Inter_400Regular'] }
    }
  },
  plugins: []
};
