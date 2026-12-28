// Writes the pages of the website from the vendored releases in external/: the documents of each base,
// the rules of the catalogue, the schemas at the addresses of their $id, and the files of the brand.
// Everything it writes is ignored by Git; change the documents in their own repository.
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { createMarkdownProcessor } from "@astrojs/markdown-remark";
import { parse } from "smol-toml";

const root = path.resolve(import.meta.dirname, "..");
const external = path.join(root, "external");
const docs = path.join(root, "src/content/docs");
const generated = path.join(root, "src/generated");
const publicFolder = path.join(root, "public");

// The documents of every release: [file in the release, address on the website, label in the sidebar].
const SOURCES = {
  "handbook-base": [
    ["docs/quick-start.md", "handbook/quick-start", "Quick start"],
    ["spec/README.md", "handbook/specification", "Overview"],
    ["spec/profiles.md", "handbook/profiles", "Your handbook"],
    ["spec/rules.md", "handbook/rules", "Rules"],
    ["spec/deviations.md", "handbook/deviations", "Deviations and audit"],
    ["spec/kit.md", "handbook/kit", "Kit"],
    ["skills/adopt-open-conventions/references/migrate.md", "handbook/migrate", "Move an existing handbook"],
    ["skills/adopt-open-conventions/references/one-repository.md", "handbook/one-repository", "Everything in one repository"],
    ["docs/translations.md", "handbook/translations", "Translations"],
    ["docs/reference-tool.md", "handbook/tool", "The tool handbook.py"],
  ],
  "brand-base": [
    ["docs/quick-start.md", "brand/quick-start", "Quick start"],
    ["spec/README.md", "brand/specification", "Overview"],
    ["spec/identity.md", "brand/identity", "Identity"],
    ["spec/colour.md", "brand/colour", "Colour"],
    ["spec/assets.md", "brand/assets", "Assets"],
    ["spec/naming.md", "brand/naming", "File names"],
    ["spec/architecture.md", "brand/architecture", "Several brands"],
    ["spec/release.md", "brand/release", "Release"],
    ["spec/designers.md", "brand/designers", "For designers"],
    ["docs/reference-tool.md", "brand/tool", "The tool brand.py"],
  ],
  "design-system-base": [
    ["docs/quick-start.md", "design-system/quick-start", "Quick start"],
    ["spec/README.md", "design-system/specification", "Overview"],
    ["spec/vocabulary.md", "design-system/vocabulary", "Vocabulary"],
    ["spec/modes.md", "design-system/modes", "Modes"],
    ["spec/outputs.md", "design-system/outputs", "Outputs"],
    ["spec/contents.md", "design-system/contents", "Contents of a release"],
    ["spec/products.md", "design-system/products", "Products"],
    ["spec/checks.md", "design-system/checks", "Checks"],
    ["docs/translation.md", "design-system/existing-tokens", "Existing tokens"],
    ["docs/reference-tool.md", "design-system/tool", "The tool ds.py"],
  ],
  common: [
    ["spec/README.md", "common/specification", "Overview"],
    ["spec/releases.md", "common/releases", "Releases"],
    ["spec/tooling.md", "common/tooling", "Tools and findings"],
    ["spec/extension-model.md", "common/extension-model", "Extending a base"],
    ["spec/glossary.md", "common/glossary", "Glossary"],
    ["docs/reference-tool.md", "common/tool", "Release tools"],
  ],
};
// Documents of a release that the website leaves out on purpose; another one that is not listed stops the build.
const LEFT_OUT = new Set([]);
const RELEASES = Object.keys(SOURCES);
const EMOJI = /^(\p{Extended_Pictographic}\uFE0F?\s+)+/u;

const read = (...parts) => readFile(path.join(external, ...parts), "utf8");
const versions = Object.fromEntries(
  await Promise.all(RELEASES.map(async (name) => [name, JSON.parse(await read(name, "manifest.json")).version])),
);
const pages = new Map(
  RELEASES.flatMap((name) => SOURCES[name].map(([file, slug]) => [`${name}/${file}`, `/${slug}/`])),
);

/** The anchor of a heading that starts with an emoji on GitHub and without it here. */
const withoutEmoji = (hash) => hash.replace(/^#-(?=[a-z])/, "#");

/** The address of a link in a document of a release: a page of the website, else the file on GitHub. A link
 * to the main branch of a base leads to the same document of the release that the website shows. */
function address(release, file, link) {
  if (link.startsWith("#")) return withoutEmoji(link);
  const main = link.match(/^https:\/\/github\.com\/openconventions\/([^/]+)\/(?:blob|tree)\/main\/([^#]+)(#.*)?$/);
  if (main && RELEASES.includes(main[1])) {
    const page = pages.get(`${main[1]}/${main[2]}`);
    return page ? page + withoutEmoji(main[3] ?? "") : link;
  }
  if (/^([a-z]+:|\/)/i.test(link)) return link;
  const [target, anchor] = link.split("#");
  let inside = path.posix.normalize(path.posix.join(path.posix.dirname(file), target));
  if (inside.startsWith("../")) throw new Error(`${release}/${file}: ${link} leaves the release`);
  const hash = anchor ? `#${anchor}` : "";
  // Every base ships copies of the shared specification; the website has them once.
  const own = pages.get(`${release}/${inside}`) ?? pages.get(`common/${inside.replace(/^spec\/common\//, "spec/")}`);
  if (inside.startsWith("spec/common/") || pages.has(`${release}/${inside}`)) {
    if (own) return own + withoutEmoji(hash);
  }
  inside = inside.replace(/\/$/, "");
  if (!existsSync(path.join(external, release, inside))) throw new Error(`${release}/${file}: ${link} leads nowhere`);
  const kind = path.extname(inside) || inside === "VERSION" ? "blob" : "tree";
  return `https://github.com/openconventions/${release}/${kind}/v${versions[release]}/dist/${inside}${hash}`;
}

/** Applies change to the text outside code blocks. */
function outsideFences(text, change) {
  return text
    .split(/(^[ \t]*(?:```|~~~)[\s\S]*?^[ \t]*(?:```|~~~)[ \t]*$)/m)
    .map((part, index) => (index % 2 ? part : change(part)))
    .join("");
}

const withLinks = (release, file) => (text) =>
  text
    .replace(/`[^`]*`|(\]\()([^)\s]+)(\))/g, (all, open, link, close) =>
      open ? open + address(release, file, link) + close : all,
    )
    .replace(/^(\[[^\]]+\]:\s+)(\S+)/gm, (_, label, link) => label + address(release, file, link));

const plain = (text) =>
  text
    .replace(/\[([^\]]+)\](?:\([^)]*\)|\[[^\]]*\])/g, "$1")
    .replace(/\[([^\]]+)\]/g, "$1")
    .replace(/[`*]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** The first sentences of the first paragraph, for search engines: as many as 160 characters hold. A
 * paragraph that only introduces a list says nothing without it, so then the title has to do. */
function description(title, body) {
  const paragraph = body.split(/\n\s*\n/).find((block) => /^[A-Z`[*]/.test(block.trim())) ?? "";
  const sentences = plain(paragraph).match(/.+?[.!?](?=\s+[A-Z`]|$)/g) ?? [];
  let text = sentences[0]?.trim() ?? "";
  for (const next of sentences.slice(1)) {
    if (`${text} ${next.trim()}`.length > 160) break;
    text += ` ${next.trim()}`;
  }
  return text || `${title}: a page of the documentation of Open Conventions.`;
}

async function page(slug, fields, body) {
  const target = path.join(docs, `${slug}.md`);
  await mkdir(path.dirname(target), { recursive: true });
  const front = Object.entries(fields).map(([key, value]) => `${key}: ${JSON.stringify(value)}`);
  await writeFile(target, `---\n${front.join("\n")}\n---\n\n${body.trim()}\n`);
}

async function documents() {
  for (const release of RELEASES) {
    for (const folder of ["spec", "docs"].filter((name) => existsSync(path.join(external, release, name)))) {
      for (const name of (await readdir(path.join(external, release, folder))).filter((name) => name.endsWith(".md"))) {
        const file = `${release}/${folder}/${name}`;
        if (!pages.has(file) && !LEFT_OUT.has(file)) throw new Error(`${file} is new: add it to SOURCES or to LEFT_OUT`);
      }
    }
  }
  for (const release of RELEASES) {
    for (const [file, slug, label] of SOURCES[release]) {
      const text = (await read(release, file)).replace(/<!--[\s\S]*?-->\n?/g, "");
      const [, heading, body] = text.match(/^# (.+)\n([\s\S]*)$/);
      const title = plain(heading).replace(EMOJI, "");
      const tag = `v${versions[release]}`;
      const shown = `\n\nThis page describes the release [${tag}](https://github.com/openconventions/${release}/releases/tag/${tag}).\n`;
      await page(
        slug,
        {
          title,
          description: description(title, body),
          editUrl: `https://github.com/openconventions/${release}/blob/main/${file}`,
          sidebar: { label },
        },
        // The signposts of the repositories; the website has its own navigation.
        outsideFences(body, (text) =>
          withLinks(release, file)(text).replace(/^(#{2,} )(.+)$/gm, (_, level, heading) => level + heading.replace(EMOJI, "")),
        ) + (/^(spec\/README|docs\/quick-start)\.md$/.test(file) ? shown : ""),
      );
    }
  }
}

/** The rules of the catalogue in English with the default of every parameter. */
async function rules() {
  const base = path.join(external, "handbook-base");
  const catalogue = parse(await read("handbook-base", "catalog/catalog.toml"));
  const found = [];
  const parameters = {
    organisation: "Example Co",
    licence: "CC-BY-4.0",
    copyright: "2026 Example Co",
    repositories: "https://git.example.com/example-co",
    release_name: "example-co/handbook",
    release_version: "1.0.0",
  };
  for (const family of (await readdir(path.join(base, "catalog/rules"))).sort()) {
    for (const file of await readdir(path.join(base, "catalog/rules", family))) {
      if (!file.endsWith(".en.md")) continue;
      const text = await readFile(path.join(base, "catalog/rules", family, file), "utf8");
      const [, front, body] = text.match(/^\+\+\+\n([\s\S]*?)\n\+\+\+\n([\s\S]*)$/);
      const meta = parse(front);
      if (!["active", "deprecated", undefined].includes(meta.status)) continue;
      for (const [name, spec] of Object.entries(meta.params ?? {})) parameters[name] = spec.default;
      const sections = {};
      for (const block of body.split(/^## (?=(?:Rule|Why|Example)$)/m).slice(1)) {
        const [name, ...rest] = block.split("\n");
        sections[name.trim()] = rest.join("\n").trim();
      }
      found.push({ ...meta, family: family.toUpperCase(), sections, file: `catalog/rules/${family}/${file}` });
    }
  }
  const fill = (text) => {
    for (let depth = 0; depth < 3; depth++) {
      text = text.replace(/(?<!\$)\{\{\s*([a-z][a-z0-9_]*)\s*\}\}/g, (all, name) =>
        name in parameters ? String(parameters[name]) : all,
      );
    }
    return text;
  };
  const areas = Object.entries(catalogue.areas).map(([key, area]) => ({ key, ...area }));
  const areaOf = Object.fromEntries(areas.flatMap((area) => area.families.map((family) => [family, area.key])));
  const ids = new Set(found.map((rule) => rule.id));
  const linkRules = (text, self) =>
    text
      .split(/(`[^`]*`|\[[^\]]*\]\([^)]*\))/)
      .map((part, index) =>
        index % 2
          ? part
          : part.replace(/\b[A-Z]{2,6}-[1-9]\d*\b/g, (id) =>
              ids.has(id) && id !== self ? `[${id}](/rules/${areaOf[id.split("-")[0]]}/#${id.toLowerCase()})` : id,
            ),
      )
      .join("");
  const number = (rule) => Number(rule.id.split("-")[1]);
  for (const rule of found) {
    rule.title = fill(rule.title);
    rule.short = fill(rule.short);
    rule.area = areaOf[rule.family];
    for (const name of Object.keys(rule.sections)) {
      rule.sections[name] = outsideFences(fill(rule.sections[name]), (text) =>
        linkRules(withLinks("handbook-base", rule.file)(text), rule.id),
      );
    }
  }
  const used = areas.filter((area) => found.some((rule) => rule.area === area.key));
  for (const area of used) {
    const own = area.families.flatMap((family) =>
      found.filter((rule) => rule.family === family).sort((a, b) => number(a) - number(b)),
    );
    const packs = [...new Set(own.map((rule) => rule.pack))].map(
      (name) => `- \`${name}\`: ${catalogue.packs[name].description}`,
    );
    const blocks = [
      area.when?.en ? `Read these rules before you ${area.when.en}.` : "",
      `These rules are in the ${packs.length > 1 ? "packs" : "pack"}:\n\n${packs.join("\n")}`,
    ];
    for (const rule of own) {
      const scope = [
        rule.applies_to?.kind?.includes("all") === false ? `repositories with ${rule.applies_to.kind.join(", ")}` : "",
        rule.applies_to?.visibility?.includes("all") === false ? `${rule.applies_to.visibility.join(", ")} repositories` : "",
      ].filter(Boolean);
      blocks.push(
        `## ${rule.id} ${rule.title}`,
        `<p class="rule-facts"><strong>${rule.level}</strong> in the pack <code>${rule.pack}</code>` +
          `${scope.length ? `, for ${scope.join(", ")}` : ""}</p>`,
        rule.sections.Rule,
        rule.sections.Why ? `<p class="rule-why">Why</p>\n\n${rule.sections.Why}` : "",
        rule.sections.Example ? `<details>\n<summary>Example</summary>\n\n${rule.sections.Example}\n\n</details>` : "",
      );
    }
    await page(
      `rules/${area.key}`,
      {
        title: area.title.en,
        description: `${area.title.en}: rules of the catalogue of Open Conventions, with reasons and examples.`,
        editUrl: `https://github.com/openconventions/handbook-base/tree/main/catalog/rules`,
        tableOfContents: { minHeadingLevel: 2, maxHeadingLevel: 2 },
      },
      blocks.filter(Boolean).join("\n\n"),
    );
  }
  const list = used.map((area) => {
    const rows = found
      .filter((rule) => rule.area === area.key)
      .sort((a, b) => area.families.indexOf(a.family) - area.families.indexOf(b.family) || number(a) - number(b))
      .map((rule) => `- [${rule.id}](/rules/${area.key}/#${rule.id.toLowerCase()}) ${rule.title}`);
    return `## [${area.title.en}](/rules/${area.key}/)\n\n${rows.join("\n")}`;
  });
  await page(
    "rules/index",
    {
      title: "All rules",
      description: `The ${found.length} rules of the catalogue of Open Conventions, by subject.`,
      editUrl: false,
      sidebar: { label: "All rules" },
    },
    `The catalogue has ${found.length} rules in English and German. A handbook takes the packs it needs and shows its ` +
      "own values where these pages show the defaults. A `MUST` rule needs a registered exception to depart from " +
      "it, a `SHOULD` rule only a reason ([deviations](/handbook/deviations/)).\n\n" +
      `${list.join("\n\n")}`,
  );
  return { found, areas: used };
}

/** Every schema at the address of its $id. An address that was published once stays: the build stops when a
 * release no longer holds a schema of schema-addresses.txt, or holds one that is not in it. */
async function schemas() {
  const listed = (await readFile(path.join(root, "scripts/schema-addresses.txt"), "utf8")).split("\n").filter(Boolean);
  const written = [];
  for (const release of RELEASES) {
    const folder = path.join(external, release, "schemas");
    for (const version of (await readdir(folder)).filter((name) => /^v\d+$/.test(name))) {
      for (const file of await readdir(path.join(folder, version))) {
        const id = new URL(JSON.parse(await readFile(path.join(folder, version, file), "utf8")).$id);
        const target = path.join(publicFolder, id.pathname);
        await mkdir(path.dirname(target), { recursive: true });
        await cp(path.join(folder, version, file), target);
        written.push(id.pathname);
      }
    }
  }
  const missing = listed.filter((address) => !written.includes(address));
  if (missing.length) throw new Error(`published schemas are gone: ${missing.join(", ")}; keep a copy of them`);
  const added = written.filter((address) => !listed.includes(address));
  if (added.length) throw new Error(`new schemas: add ${added.join(", ")} to scripts/schema-addresses.txt`);
}

/** The rules of the start page as people and agents read them. */
async function demo({ found }) {
  const markdown = await createMarkdownProcessor();
  const html = async (text) => (await markdown.render(text)).code;
  const first = (text) => text.split(/\n\s*\n/)[0];
  const chosen = ["SEC-1", "WORK-2", "DOC-5", "CODE-7"].map((id) => found.find((rule) => rule.id === id)).filter(Boolean);
  const data = await Promise.all(
    chosen.map(async (rule) => ({
      id: rule.id,
      title: rule.title,
      file: rule.file.replace("catalog/", ""),
      people: { rule: await html(first(rule.sections.Rule)), why: await html(first(rule.sections.Why)) },
      agents: `- **${rule.id}**${rule.level === "SHOULD" ? "" : ` (${rule.level})`}: ${rule.short}`,
    })),
  );
  await mkdir(generated, { recursive: true });
  await writeFile(path.join(generated, "start.json"), JSON.stringify({ rules: data, count: found.length }, null, 2));
}

async function brand() {
  const folder = path.join(external, "brand");
  for (const [from, to] of [
    ["favicon/favicon.svg", "favicon.svg"],
    ["favicon/favicon.ico", "favicon.ico"],
    ["social/open-conventions-og-1200.png", "social.png"],
  ]) {
    await cp(path.join(folder, from), path.join(publicFolder, to));
  }
}

for (const folder of [docs, generated, publicFolder]) await rm(folder, { recursive: true, force: true });
await mkdir(publicFolder, { recursive: true });
await documents();
const catalogue = await rules();
await Promise.all([schemas(), demo(catalogue), brand()]);
await writeFile(
  path.join(generated, "sidebar.json"),
  JSON.stringify(
    {
      ...Object.fromEntries(RELEASES.map((name) => [name, SOURCES[name].map(([, slug, label]) => ({ slug, label }))])),
      rules: [
        { slug: "rules", label: "All rules" },
        ...catalogue.areas.map((area) => ({ slug: `rules/${area.key}`, label: area.title.en })),
      ],
    },
    null,
    2,
  ),
);
console.log(`content: ${pages.size} documents, ${catalogue.found.length} rules`);
