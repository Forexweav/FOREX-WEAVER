import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        weaver: { 50: "#eef6ff", 500: "#2563eb", 600: "#1d4ed8", 900: "#0b1b3a" },
      },
    },
  },
  plugins: [],
} satisfies Config;
