/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          50: "#eef2f9",
          100: "#d6e0f0",
          600: "#1b3b6f",
          700: "#15305b",
          800: "#0f2547",
          900: "#091830",
        },
        teal: {
          50: "#f0fdfa",
          100: "#ccfbf1",
          500: "#14b8a6",
          600: "#0d9488",
          700: "#0f766e",
        },
      },
      fontFamily: {
        sans: ["IBM Plex Sans Arabic", "Cairo", "Tajawal", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "IBM Plex Sans Arabic", "monospace"],
      },
    },
  },
  plugins: [],
};
