# 1. Licensing

Applies to: **every repository**. 1.1, 1.2 and 1.4 are for open-source repositories; a
closed-source repository follows [section 11](11-closed-source.md) instead. The
[`licensing`](https://github.com/vivo-us/vivo-coding-standards/blob/master/plugins/vivo-standards/skills/licensing/SKILL.md) skill carries the detail.

## 1.1 Apache-2.0 everywhere _(open source only; see [11](11-closed-source.md))_

- The repository root has a `LICENSE` file with the unmodified Apache License 2.0 text.
- Every `package.json` in the repository, private packages included, has
  `"license": "Apache-2.0"`.
- GitHub must detect the license (the repo's About box shows "Apache-2.0"). If it doesn't, the
  `LICENSE` file has been edited; restore the original text.

## 1.2 NOTICE file _(open source only; see [11](11-closed-source.md))_

Every repository has a `NOTICE` file at the root:

```text
<Product>
Copyright <year> VIVO

Licensed under the Apache License, Version 2.0 (see LICENSE).
```

The copyright holder is always **VIVO**, never a person; `<year>` is the year the repository was
created. A published package that carries its own `NOTICE` follows the same rule, and every
`author` field in a `package.json` is `VIVO`.

Add a paragraph below that for each of these:

- **Bundled third-party software** that a released artifact carries under its own license (for
  example, a container image that includes the Node.js runtime or a native library).
- **Copied-in code** (see 1.3): the file, where it came from, its copyright line and its license.
- **Downloaded material** that a script fetches at build time but the repository doesn't include.

## 1.3 Third-party code

**Dependencies** must be under a permissive license that is compatible with Apache-2.0:

| Allowed                                                                                                          | Not allowed                                                                                  |
| ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| MIT, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0, 0BSD, BlueOak-1.0.0, CC0-1.0, CC-BY-4.0, Unlicense, Python-2.0 | GPL (any version), AGPL, SSPL, BUSL, Commons Clause, "non-commercial" or unlicensed packages |

CI checks every production dependency against this allowlist and fails on anything else
(`npm run license:check`). The check covers production dependencies only: packages the lockfile
marks `dev` or `devOptional` don't ship, matching the image's `npm ci --omit=dev --omit=optional`.
A CC-BY-4.0 dependency (Font Awesome's icons, for example) is credited in `NOTICE`, which is the
attribution that license requires. Use the shared [`scripts/check-licenses.ts`](https://github.com/vivo-us/vivo-coding-standards/blob/master/shared/scripts/check-licenses.ts) ([4.7](04-tooling.md#47-shared-scripts)),
which reads each shipped package's license and evaluates `OR` / `AND` expressions.

**Exceptions** (for example, LGPL-3.0 libvips, which `sharp` bundles as a separate native library)
are listed by package name in `license-exceptions.json` _and_ credited in `NOTICE` with their
license. Each exception needs a maintainer's approval in the PR that adds it.

**Copied-in code** (a file or function taken from another project) keeps its original license
header in the file and is credited in `NOTICE`. It must be under a license from the allowed column.

## 1.4 Contributions _(open source only; see [11](11-closed-source.md))_

Contributions are licensed under Apache-2.0 by section 5 of the license itself. There is no CLA
and no DCO sign-off. `CONTRIBUTING.md` says so in one line:

> By submitting a contribution you agree that it is licensed under the Apache License 2.0, as
> section 5 of the license provides.
