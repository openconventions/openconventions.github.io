# AGENTS.md – openconventions.github.io

The documentation website of Open Conventions, built with Astro Starlight from the vendored releases
of the bases.

Read `.agents/handbook.md` first: it is the handbook of the project, vendored in
`external/handbook/`. Before you change a convention, read the
[roadmap](https://github.com/openconventions/handbook/blob/main/docs/roadmap.md) and the
[decisions](https://github.com/openconventions/handbook/blob/main/docs/decisions/README.md) too.

@.agents/handbook.md

## Commands

Tools come from the Nix dev shell (`nix develop` or direnv).

- `npm run dev` – writes the pages and serves the website locally; run `npm ci` once before.
- `scripts/build` – installs the locked packages and builds the website into `dist/`.
- `scripts/check` – the check gate; its `scripts/check-local` builds the website and so finds broken
  links between the pages. Green before every commit.

## Hard rules

- Texts come from the releases in `external/`. Correct a mistake in the repository it comes from,
  never here. Only the start page and the footer (`src/pages/`, `src/components/`) have words of
  their own.
- `public/`, `src/content/docs/`, `src/generated/` and `dist/` are generated and not in Git. Change
  `scripts/content.mjs` instead.
- A schema stays reachable at the address its `$id` names, also after a new major version:
  `scripts/schema-addresses.txt` lists every published address, and the build stops when one is
  missing.
- The address of a rule is its ID, such as `/rules/security/#sec-1`.
- Colours, fonts and logos come from the release of `brand`. No page loads anything from another
  server.
- Look at a visual change in a browser: light and dark, wide and narrow.

## Deviations from the handbook

Deviations of this repository are in `repository.toml`.
