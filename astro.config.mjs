import { existsSync, readFileSync } from "node:fs";
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import starlightLinksValidator from "starlight-links-validator";
import { dark, light } from "./src/styles/code-themes.mjs";

const file = new URL("./src/generated/sidebar.json", import.meta.url);
if (!existsSync(file)) throw new Error("The pages are missing: run npm run content first.");
const pages = JSON.parse(readFileSync(file, "utf8"));
const site = "https://openconventions.github.io";

export default defineConfig({
  site,
  trailingSlash: "always",
  integrations: [
    starlight({
      title: "Open Conventions",
      description: "Handbooks, brands and design systems as versioned files that people and agents both read.",
      favicon: "/favicon.svg",
      head: [
        { tag: "link", attrs: { rel: "icon", href: "/favicon.ico", sizes: "32x32" } },
        { tag: "meta", attrs: { property: "og:image", content: `${site}/social.png` } },
        { tag: "meta", attrs: { property: "og:image:alt", content: "Open Conventions" } },
      ],
      social: [{ icon: "github", label: "GitHub", href: "https://github.com/openconventions" }],
      customCss: ["./src/styles/site.css"],
      components: { Hero: "./src/components/Hero.astro", SiteTitle: "./src/components/SiteTitle.astro" },
      expressiveCode: {
        themes: [dark, light],
        useStarlightUiThemeColors: true,
        styleOverrides: { borderRadius: "0.5rem", frames: { shadowColor: "transparent" } },
      },
      sidebar: [
        { label: "Handbook", items: pages["handbook-base"] },
        { label: "Rules", items: pages.rules },
        { label: "Brand", items: pages["brand-base"] },
        { label: "Design system", items: pages["design-system-base"] },
        { label: "Shared by all", items: pages.common, collapsed: true },
      ],
      plugins: [starlightLinksValidator({ exclude: ["/", "/*/schemas/**"] })],
    }),
  ],
});
