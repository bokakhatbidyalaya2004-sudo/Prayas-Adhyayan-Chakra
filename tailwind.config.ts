import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17382f",
        leaf: "#287252",
        cream: "#f7f5ee",
        saffron: "#e5a331",
      },
      fontFamily: {
        sans: ["Arial", "Helvetica", "sans-serif"],
      },
      boxShadow: {
        card: "0 16px 50px rgba(27, 54, 43, .08)",
      },
    },
  },
  plugins: [],
};

export default config;
