<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)"
    srcset="external/brand/logo/svg/open-conventions-logo-horizontal-color-on-dark.svg">
  <img alt="Open Conventions" width="340"
    src="external/brand/logo/svg/open-conventions-logo-horizontal-color-on-light.svg">
</picture>

# openconventions.github.io

**The documentation website of Open Conventions.**<br>
For people who look after the website. To read it, go to [openconventions.github.io][website].

[Quick start](#-quick-start) ·
[How it works](#-how-it-works) ·
[Open&nbsp;Conventions][open-conventions]

</div>

## 🌱 What you get

- **Every document in one place.** The guides and specifications of all bases, with a search.
- **The rule catalogue.** Every rule on a page of its area.
- **The schemas** at the addresses that their `$id` names.

## 🚀 Quick start

In the Nix dev shell (`nix develop` or direnv):

```sh
npm ci
npm run dev
```

`scripts/build` builds the website into `dist/`, and `scripts/check` runs every check.

## 🧭 How it works

The website has no text of its own except the start page. `scripts/content.mjs` takes the documents,
rules and schemas from the releases in `external/` and writes the pages from them. So a mistake in a
text is corrected in the repository it comes from.

To show a new release, raise its tag in `vendir.yml`, run `vendir sync` and `scripts/check`. After a
merge, GitHub builds the website and publishes it.

## 🤝 Contribute

The [contribution guide](https://github.com/openconventions/.github/blob/main/CONTRIBUTING.md) says
how. Agents read [AGENTS.md](AGENTS.md) first.

## 📜 Licence

The code is under [Apache-2.0](LICENSES/Apache-2.0.txt), texts are under
[CC BY 4.0](LICENSES/CC-BY-4.0.txt). The logo has [its own terms][brand].

[website]: https://openconventions.github.io
[open-conventions]: https://github.com/openconventions
[brand]: https://github.com/openconventions/brand/blob/main/RIGHTS.md
