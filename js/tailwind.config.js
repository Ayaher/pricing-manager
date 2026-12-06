/* Paleta derivada das cores oficiais BBEX (#0A1653 navy + #FFFCFC papel).
   brand = ramp do navy oficial; slate = neutros com o mesmo matiz da marca. */
tailwind.config = {
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "sans-serif"],
      },
      colors: {
        brand: {
          50: "#EEF4FF",
          100: "#DEE8FE",
          200: "#C6D4F6",
          300: "#A2B6E8",
          400: "#7D96D7",
          500: "#4F69BB",
          600: "#3C57A9",
          700: "#253A86",
          800: "#152666",
          900: "#0A1653",
          950: "#03072F",
        },
        slate: {
          50: "#FFFCFC",
          100: "#F4F1F4",
          200: "#E6E3EC",
          300: "#D2CFDD",
          400: "#9A99B3",
          500: "#6A6B8C",
          600: "#4C4F73",
          700: "#353A63",
          800: "#1C2148",
          900: "#0C1236",
          950: "#050A26",
        },
      },
    },
  },
};
