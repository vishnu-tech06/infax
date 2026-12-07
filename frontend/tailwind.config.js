/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', '"Inter"', "system-ui", "sans-serif"],
        editorial: ['"Instrument Serif"', "Georgia", "serif"],
        sans: ['"Inter"', "system-ui", "-apple-system", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        canvas: "rgb(var(--bg-canvas) / <alpha-value>)",
        panel: "rgb(var(--bg-panel) / <alpha-value>)",
        elevated: "rgb(var(--bg-elevated) / <alpha-value>)",
        subtle: "rgb(var(--bg-subtle) / <alpha-value>)",
        ink: "rgb(var(--text-primary) / <alpha-value>)",
        muted: "rgb(var(--text-secondary) / <alpha-value>)",
        faint: "rgb(var(--text-faint) / <alpha-value>)",
        line: "rgb(var(--border-line) / <alpha-value>)",
        accent: {
          DEFAULT: "rgb(var(--accent-blue) / <alpha-value>)",
          soft: "rgb(var(--accent-blue-soft) / <alpha-value>)",
          ink: "rgb(var(--accent-blue-ink) / <alpha-value>)",
        },
        orange: {
          vivid: "rgb(var(--accent-orange) / <alpha-value>)",
          soft: "rgb(var(--accent-orange-soft) / <alpha-value>)",
        },
        gold: {
          DEFAULT: "rgb(var(--accent-gold) / <alpha-value>)",
          soft: "rgb(var(--accent-gold-soft) / <alpha-value>)",
        },
      },
      keyframes: {
        fadeSlideUp: {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        textReveal: {
          "0%": { opacity: "0", transform: "translateY(105%) skewY(2deg)" },
          "100%": { opacity: "1", transform: "translateY(0) skewY(0deg)" },
        },
        imageReveal: {
          "0%": {
            clipPath: "inset(16% 0% 0% 0% round 1.25rem)",
            transform: "scale(1.06)",
          },
          "100%": {
            clipPath: "inset(0% 0% 0% 0% round 1.25rem)",
            transform: "scale(1)",
          },
        },
        foilSweep: {
          "0%": { backgroundPosition: "0% 50%" },
          "50%": { backgroundPosition: "100% 50%" },
          "100%": { backgroundPosition: "0% 50%" },
        },
        scaleIn: {
          "0%": { opacity: "0", transform: "scale(0.96) translateY(6px)" },
          "100%": { opacity: "1", transform: "scale(1) translateY(0)" },
        },
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        kenBurns: {
          "0%, 100%": { transform: "scale(1)" },
          "50%": { transform: "scale(1.07)" },
        },
        zoomInOut: {
          "0%": { opacity: "0", transform: "scale(0.9)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        floatSlow: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-6px)" },
        },
      },
      animation: {
        "fade-slide-up": "fadeSlideUp 0.36s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "text-reveal": "textReveal 0.72s cubic-bezier(0.19, 1, 0.22, 1) both",
        "image-reveal": "imageReveal 0.9s cubic-bezier(0.19, 1, 0.22, 1) both",
        "foil-sweep": "foilSweep 7s ease-in-out infinite",
        "ken-burns": "kenBurns 14s ease-in-out infinite",
        "float-slow": "floatSlow 6s ease-in-out infinite",
        "zoom-in": "zoomInOut 0.28s cubic-bezier(0.19, 1, 0.22, 1) forwards",
        "scale-in": "scaleIn 0.24s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "fade-in": "fadeIn 0.2s ease-out forwards",
        shimmer: "shimmer 1.8s linear infinite",
      },
    },
  },
  plugins: [],
};
