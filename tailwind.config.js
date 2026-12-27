/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          50: "#eff4fb",
          100: "#dce8f7",
          600: "#2867c7",
          700: "#1d4473",
          800: "#16365f",
          900: "#102b55",
        },
        ai: { 500: "#7860d8", 600: "#654cc4" },
        gold: { 400: "#f3b544", 500: "#e5a52e" },
        teal: {
          50: "#e6f7f6",
          100: "#c9edea",
          500: "#2bbdb4",
          600: "#18a6a0",
          700: "#12857f",
        },
      },
      boxShadow: {
        card: "0 2px 8px rgba(16,43,85,.04), 0 8px 24px rgba(16,43,85,.035)",
        lift: "0 10px 28px rgba(16,43,85,.08)",
      },
      borderRadius: { card: "16px", btn: "12px" },
      fontFamily: {
        sans: ["Cairo", "Tajawal", "IBM Plex Sans Arabic", "system-ui", "sans-serif"],
        display: ["Tajawal", "Cairo", "IBM Plex Sans Arabic", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "Cairo", "monospace"],
      },
    },
  },
  plugins: [],
};
