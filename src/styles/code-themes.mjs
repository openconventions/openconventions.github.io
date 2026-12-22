// Code in the two colours of the brand: weight and slant mark the syntax, not more colours.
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

export const light = theme("open-conventions-light", "light", "#253ba4", "#5162b6", "#e9ecfb");
export const dark = theme("open-conventions-dark", "dark", "#f6f7ff", "#c3caec", "#1e3190");
