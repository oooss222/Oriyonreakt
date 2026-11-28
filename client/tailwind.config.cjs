/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: "#17152A",
          50: "#F1F0F7",
          100: "#E5E3EE",
          200: "#CFCBDD",
          300: "#A19BB0",
          400: "#635D76",
          500: "#4D4760",
          600: "#37314C",
          700: "#28233E",
          800: "#17152A",
          900: "#131025",
        },
        sun: {
          DEFAULT: "#4C39D0",
          50: "#F1EEFF",
          100: "#E6E0FF",
          200: "#CDC1FF",
          300: "#AB97FF",
          400: "#8971F8",
          500: "#4C39D0",
          600: "#3E2DB9",
          700: "#3A2AA8",
          800: "#30217E",
        },
        lagoon: {
          DEFAULT: "#0E7C7B",
          50: "#E8F6F6",
          100: "#C5E8E7",
          200: "#8FD0CF",
          500: "#0E7C7B",
          600: "#0B6362",
          700: "#084C4B",
        },
        mist: {
          DEFAULT: "#F6F5FA",
          50: "#FBFAFE",
          100: "#F6F5FA",
          200: "#E9E6F1",
        },
        brand: {
          DEFAULT: "#17152A",
          50: "#F1F0F7",
          600: "#17152A",
          700: "#131025",
          800: "#0D0B1B",
        },
        accent: {
          DEFAULT: "#4C39D0",
          50: "#F1EEFF",
          100: "#E6E0FF",
          500: "#4C39D0",
          600: "#3E2DB9",
          700: "#3A2AA8",
        },
      },
      screens: {
        xs: "360px",
        sm: "480px",
        md: "768px",
        lg: "1024px",
        xl: "1280px",
        "2xl": "1440px",
        "3xl": "1920px",
      },
      fontFamily: {
        /* Manrope covers Cyrillic; Outfit is Latin-only in self-hosted subset */
        display: [
          "Manrope",
          "ui-sans-serif",
          "system-ui",
          "sans-serif",
        ],
        sans: [
          "Manrope",
          "ui-sans-serif",
          "system-ui",
          "sans-serif",
        ],
      },
      container: {
        center: true,
        padding: {
          DEFAULT: "0.75rem",
          xs: "1rem",
          md: "1.25rem",
          lg: "1.5rem",
        },
        screens: {
          "2xl": "90rem",
        },
      },
      borderRadius: {
        card: "1rem",
      },
      boxShadow: {
        soft: "0 1px 2px rgb(28 27 26 / 0.05)",
        lift: "0 8px 24px rgb(28 27 26 / 0.08)",
      },
      backgroundImage: {
        horizon:
          "radial-gradient(ellipse 90% 55% at 50% -15%, rgb(76 57 208 / 0.12), transparent 55%), radial-gradient(ellipse 60% 40% at 100% 0%, rgb(14 124 123 / 0.08), transparent 50%), linear-gradient(180deg, #FBFAFE 0%, #F6F5FA 45%, #EEF1F4 100%)",
      },
    },
  },
  plugins: [],
};
