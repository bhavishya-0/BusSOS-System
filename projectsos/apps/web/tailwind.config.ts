import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/features/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: "#07090D",
          secondary: "#0B1018",
          surface: "#111824",
          elevated: "#182231",
        },
        border: {
          subtle: "#253244",
        },
        sos: {
          crimson: "#E63946",
          bright: "#FF4D5A",
        },
        cyan: {
          electric: "#38BDF8",
        },
        status: {
          success: "#34D399",
          warning: "#FBBF24",
        },
        text: {
          primary: "#F8FAFC",
          secondary: "#A1AAB8",
          muted: "#64748B",
        },
      },
      fontFamily: {
        sans: ["'Inter'", "system-ui", "sans-serif"],
        display: ["'Space Grotesk'", "'Inter'", "sans-serif"],
        mono: ["'JetBrains Mono'", "monospace"],
      },
      backgroundImage: {
        "grid-pattern":
          "linear-gradient(to right, rgba(37, 50, 68, 0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(37, 50, 68, 0.28) 1px, transparent 1px)",
        "radial-cyan":
          "radial-gradient(circle at center, rgba(56, 189, 248, 0.14) 0%, transparent 70%)",
        "radial-crimson":
          "radial-gradient(circle at center, rgba(230, 57, 70, 0.18) 0%, transparent 70%)",
      },
      keyframes: {
        pulseRing: {
          "0%": { transform: "scale(0.95)", opacity: "0.75" },
          "70%": { transform: "scale(1.45)", opacity: "0" },
          "100%": { transform: "scale(1.5)", opacity: "0" },
        },
        scanLine: {
          "0%": { transform: "translateY(-100%)" },
          "100%": { transform: "translateY(400%)" },
        },
      },
      animation: {
        "pulse-ring": "pulseRing 2.2s cubic-bezier(0.24, 0, 0.38, 1) infinite",
        "scan-line": "scanLine 6s linear infinite",
      },
    },
  },
  plugins: [tailwindcssAnimate],
};

export default config;
