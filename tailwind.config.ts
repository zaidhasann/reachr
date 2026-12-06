import type { Config } from "tailwindcss";
import defaultTheme from "tailwindcss/defaultTheme";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", ...defaultTheme.fontFamily.sans],
      },
      colors: {
        accent: "#be185d",
      },
      backgroundImage: {
        "fire-gradient":
          "linear-gradient(110deg, #ffdf2b 0%, #ff9026 30%, #f3418c 65%, #a46bf5 100%)",
        "fire-button":
          "linear-gradient(110deg, #e6c46f 0%, #dc9568 30%, #d7859d 65%, #aa88cb 100%)",
        "fire-soft":
          "linear-gradient(110deg, #fef3c7 0%, #ffedd5 34%, #fce7f3 68%, #ede9fe 100%)",
      },
    },
  },
  plugins: [],
};
export default config;
