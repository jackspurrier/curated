import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Named by role. ink = page, panel = cards, paper = text, gold = primary action.
        ink: "#f6f4f0",
        panel: "#ffffff",
        line: "#e4e0d9",
        mute: "#8a857c",
        paper: "#151515",
        gold: "#151515",
        coral: "#d6402f",
        mint: "#151515",
      },
      fontFamily: {
        display: ["'Hanken Grotesk'", "'Helvetica Neue'", "Helvetica", "Arial", "sans-serif"],
        sans: ["'Hanken Grotesk'", "'Helvetica Neue'", "Helvetica", "Arial", "sans-serif"],
      },
      borderRadius: { md: "3px", lg: "4px", xl: "6px", "2xl": "8px", "3xl": "10px" },
      keyframes: {
        rise: { from: { transform: "translateY(100%)" }, to: { transform: "translateY(0)" } },
        fade: { from: { opacity: "0" }, to: { opacity: "1" } },
        pop: { "0%": { transform: "scale(1)" }, "50%": { transform: "scale(1.35)" }, "100%": { transform: "scale(1)" } },
      },
      animation: {
        rise: "rise .32s cubic-bezier(.2,.9,.3,1)",
        fade: "fade .2s ease-out",
        pop: "pop .3s ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
