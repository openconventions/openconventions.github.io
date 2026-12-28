// Code in the two colours of the brand: weight and slant mark the syntax, not more colours. The quiet ink and
// the ground are shades of them for code only.
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../../external/brand/tokens/brand.css", import.meta.url), "utf8");
const colour = (name) => {
  const value = css.match(new RegExp(`--oc-palette-${name}:\\s*(#[0-9a-f]{6})\\b`, "i"))?.[1];
  if (!value) throw new Error(`the release of brand has no colour ${name}`);
  return value.toLowerCase();
};
const [ultramarine, porcelain] = [colour("ultramarine"), colour("porcelain")];
const theme = (name, type, ink, quiet, ground) => ({
  name,
  type,
  colors: { "editor.background": ground, "editor.foreground": ink },
  settings: [
    { settings: { foreground: ink, background: ground } },
    { scope: ["comment", "punctuation.definition.comment"], settings: { foreground: quiet, fontStyle: "italic" } },
    {
      scope: ["keyword", "storage", "entity.name.tag", "entity.name.function", "support.function", "entity.name.section"],
      settings: { fontStyle: "bold" },
    },
  ],
});

export const light = theme("open-conventions-light", "light", ultramarine, "#5162b6", "#e9ecfb");
export const dark = theme("open-conventions-dark", "dark", porcelain, "#c3caec", "#1e3190");
