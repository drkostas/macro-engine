/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  // The colours of web/app/globals.css. Green was eaten, yellow comes next, coral marks trouble.
  theme: { extend: { colors: require("./src/look/colours.json") } },
  plugins: [],
};
