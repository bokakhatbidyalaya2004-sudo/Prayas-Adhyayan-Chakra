import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "rgb(var(--color-ink) / <alpha-value>)",
        leaf: "rgb(var(--color-leaf) / <alpha-value>)",
        cream: "rgb(var(--color-cream) / <alpha-value>)",
        saffron: "rgb(var(--color-saffron) / <alpha-value>)",
      },
      fontFamily: {
        sans: ["var(--font-cantarell)", "sans-serif"],
      },
      boxShadow: {
        card: "0 16px 50px rgba(31, 41, 55, .08)",
      },
    },
  },
  plugins: [],
};

export default config;
