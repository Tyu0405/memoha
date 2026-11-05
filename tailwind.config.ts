import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        espresso: "#291e19",
        cream: "#fdf8f4",
        "soft-orange": "#ffebd6",
        background: "var(--background)",
        foreground: "var(--foreground)",
        card: {
          DEFAULT: "#ffffff",
          foreground: "var(--card-foreground)",
        },
        popover: {
          DEFAULT: "var(--popover)",
          foreground: "var(--popover-foreground)",
        },
        oat: "#fdf8f4",
        primary: {
          DEFAULT: "#fa7c48",
          foreground: "#ffffff",
          soft: "rgb(250 124 72 / 0.14)",
        },
        secondary: {
          DEFAULT: "#f5ece4",
          foreground: "var(--secondary-foreground)",
        },
        terracotta: {
          DEFAULT: "#fa7c48",
          soft: "#ffebd6",
        },
        muted: {
          DEFAULT: "#f6efe9",
          foreground: "#78716c",
        },
        accent: {
          DEFAULT: "rgb(250 124 72 / 0.12)",
          foreground: "var(--foreground)",
        },
        destructive: {
          DEFAULT: "oklch(60% 0.15 30 / <alpha-value>)",
          foreground: "#ffffff",
        },
        border: "rgb(124 45 18 / 0.08)",
        input: "rgb(124 45 18 / 0.14)",
        ring: "#fa7c48",
      },
      borderRadius: {
        "3xl": "1.5rem", // 24px
      },
      boxShadow: {
        soft: "var(--shadow-soft)",
        lift: "var(--shadow-lift)",
      },
      fontFamily: {
        sans: ["var(--font-body)", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        heading: ["var(--font-heading)", "\"Plus Jakarta Sans\"", "ui-sans-serif", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
