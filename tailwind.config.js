/** @type {import('tailwindcss').Config} */
/* Sanad design tokens (redesign 2026-12-31, see redesign-2026-12-31/DESIGN.md).
   Type scale is deliberately large/clear: xs=13px is the absolute minimum. */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontSize: {
        xs: ["13px", { lineHeight: "1.6" }],
        sm: ["15px", { lineHeight: "1.65" }],
        base: ["17px", { lineHeight: "1.75" }],
        lg: ["19px", { lineHeight: "1.65" }],
        xl: ["22px", { lineHeight: "1.5" }],
        "2xl": ["28px", { lineHeight: "1.4" }],
        "3xl": ["34px", { lineHeight: "1.35" }],
        "4xl": ["42px", { lineHeight: "1.25" }],
        "5xl": ["52px", { lineHeight: "1.2" }],
        "6xl": ["64px", { lineHeight: "1.15" }],
      },
      colors: {
        navy: {
          50: "#eff4fb", 100: "#dce8f7", 200: "#b9d0ec",
          600: "#2867c7", 700: "#1d4473", 800: "#16365f",
          900: "#102b55", 950: "#0a1e3d",
        },
        ai: { 50: "#f1eefe", 100: "#e3ddfb", 500: "#7860d8", 600: "#654cc4", 700: "#513da3" },
        gold: { 100: "#fdf0d5", 400: "#f3b544", 500: "#e5a52e", 600: "#c98a1b" },
        teal: {
          50: "#e6f7f6", 100: "#c9edea", 200: "#9adcd7",
          500: "#2bbdb4", 600: "#18a6a0", 700: "#12857f",
          800: "#0e6b66", 900: "#0a4f4b",
        },
        /* Legacy palette names remapped onto Sanad identity so older pages
           (emerald/slate/zinc/stone drift) render in-brand without edits. */
        emerald: {
          50: "#e6f7f6", 100: "#c9edea", 200: "#9adcd7", 300: "#5cc9c2",
          400: "#2bbdb4", 500: "#18a6a0", 600: "#12857f", 700: "#0e6b66",
          800: "#16365f", 900: "#102b55", 950: "#0a1e3d",
        },
        slate: {
          50: "#f7f9fc", 100: "#eef2f7", 200: "#e5eaf1", 300: "#cbd5e1",
          400: "#7d8ea6", 500: "#5b6b82", 600: "#475569", 700: "#334155",
          800: "#1e2a3d", 900: "#172033", 950: "#0d1420",
        },
        zinc: {
          50: "#f7f9fc", 100: "#eef2f7", 200: "#e5eaf1", 300: "#cbd5e1",
          400: "#7d8ea6", 500: "#5b6b82", 600: "#475569", 700: "#334155",
          800: "#1e2a3d", 900: "#172033", 950: "#0d1420",
        },
        indigo: {
          50: "#f1eefe", 100: "#e3ddfb", 200: "#c7bcf7", 300: "#a892ef",
          400: "#8f76e3", 500: "#7860d8", 600: "#654cc4", 700: "#513da3",
          800: "#3f2f7d", 900: "#2e2260", 950: "#1d1540",
        },
        stone: {
          50: "#f7f9fc", 100: "#eef2f7", 200: "#e5eaf1", 300: "#cbd5e1",
          400: "#7d8ea6", 500: "#5b6b82", 600: "#475569", 700: "#334155",
          800: "#1e2a3d", 900: "#172033", 950: "#0d1420",
        },
      },
      boxShadow: {
        card: "0 12px 32px -12px rgba(16,43,85,.10), 0 2px 8px rgba(16,43,85,.04)",
        lift: "0 18px 40px -14px rgba(16,43,85,.20)",
        glow: "0 10px 30px -8px rgba(24,166,160,.45)",
      },
      borderRadius: { card: "20px", btn: "14px" },
      fontFamily: {
        sans: ["Cairo", "Tajawal", "IBM Plex Sans Arabic", "system-ui", "sans-serif"],
        display: ["Tajawal", "Cairo", "IBM Plex Sans Arabic", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "Cairo", "monospace"],
      },
      maxWidth: { shell: "1440px" },
      transitionTimingFunction: { spring: "cubic-bezier(.22,1,.36,1)" },
    },
  },
  plugins: [],
};
