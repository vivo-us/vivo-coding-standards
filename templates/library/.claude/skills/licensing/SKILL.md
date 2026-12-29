---
name: licensing
description: "Licensing: Section 1. Which licenses a dependency may have, license exceptions, the NOTICE file and copied-in code, in open- and closed-source repositories. Use when adding or upgrading a dependency, copying code from another project, adding bundled software to an image, or when license:check fails."
---

# Licensing

The rules are standards section 1 (and 11.1 for closed-source repositories); this skill is how to
follow them when the dependencies change.

## Adding a Dependency (1.3)

Production dependencies must be under a permissive license compatible with Apache-2.0, in open- and
closed-source repositories alike (so closed code can be opened later):

| Allowed                                                                                                          | Not allowed                                                                                  |
| ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| MIT, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0, 0BSD, BlueOak-1.0.0, CC0-1.0, CC-BY-4.0, Unlicense, Python-2.0 | GPL (any version), AGPL, SSPL, BUSL, Commons Clause, "non-commercial" or unlicensed packages |

1. Before adding a package, check its license, and its dependencies' (`npm run license:check` after
   installing reads every shipped package).
2. Pick another package when one isn't allowed. That is the normal fix.
3. A CC-BY-4.0 dependency (Font Awesome's icons, for example) is credited in `NOTICE`: that credit
   is the attribution the license requires.
4. Only production dependencies are checked. Packages the lockfile marks `dev` or `devOptional`
   don't ship, matching the image's `npm ci --omit=dev --omit=optional`.

`license:check` runs the shared `scripts/check-licenses.ts` (4.7), which evaluates `OR` and `AND`
expressions. CI fails on anything outside the allowlist.

## Exceptions (1.3)

When a package outside the allowlist can't be avoided (LGPL-3.0 libvips, which `sharp` bundles as a
separate native library):

1. List it by package name in `license-exceptions.json`.
2. Credit it in `NOTICE` with its license.
3. Say so in the PR: every exception needs a maintainer's approval in the PR that adds it. Never add
   one on your own judgment; stop and ask.

## NOTICE (1.2)

```text
<Product>
Copyright <year> VIVO

Licensed under the Apache License, Version 2.0 (see LICENSE).
```

- The copyright holder is always **VIVO**, never a person; `<year>` is the year the repository was
  created. Every `author` field in a `package.json` is `VIVO`.
- Add a paragraph below for each of: **bundled third-party software** a released artifact carries
  under its own license (the Node.js runtime in an image, a native library); **copied-in code**;
  **downloaded material** a script fetches at build time but the repository doesn't include.
- A closed-source repository keeps the third-party paragraphs; its first lines say the code is
  proprietary instead of naming Apache-2.0 (11.1).

## Copied-in Code (1.3)

A file or function taken from another project keeps its original license header, is credited in
`NOTICE` (the file, where it came from, its copyright line and license), and must be under a license
from the allowed column.

## License Files (1.1, 11.1)

|                   | Open source                                     | Closed source                          |
| ----------------- | ----------------------------------------------- | -------------------------------------- |
| `LICENSE`         | Unmodified Apache License 2.0 text              | States the code is proprietary to VIVO |
| `package.json`    | `"license": "Apache-2.0"`, private packages too | `"license": "UNLICENSED"`              |
| `CONTRIBUTING.md` | The contribution-license line (1.4)             | No contribution-license line           |

If GitHub stops detecting Apache-2.0, the `LICENSE` text has been edited: restore the original.

## DO

- Check a package's license before adding it
- Credit bundled software, copied-in code and CC-BY-4.0 dependencies in `NOTICE`

## DON'T

- Don't add a license exception without a maintainer's approval in the PR
- Don't edit `LICENSE`, or name a person as the copyright holder or `author`

Related skills: `published-packages`, `dev`, `repository`.
