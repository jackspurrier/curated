import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0e0d12",
        panel: "#17161d",
        line: "#2a2832",
        mute: "#8d8a99",
        paper: "#f3f0ea",
        gold: "#ffb43d",
        coral: "#ff5c4d",
        mint: "#5be0a8",
      },
      fontFamily: {
        display: ["'Instrument Serif'", "Georgia", "serif"],
        sans: ["'Inter Tight'", "system-ui", "-apple-system", "sans-serif"],
      },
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
