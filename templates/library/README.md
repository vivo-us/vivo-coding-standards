# exampleo

Parse and format human-readable durations: `"1h30m"` ⇄ `5400000` milliseconds.

## Packages

| Package                              | Published | Description                                           |
| ------------------------------------ | --------- | ----------------------------------------------------- |
| [`@exampleo-io/core`](packages/core) | npm       | `parseDuration`, `formatDuration` and `DurationError` |

## Getting started

```sh
npm install @exampleo-io/core
```

```ts
import { formatDuration, parseDuration } from "@exampleo-io/core";

parseDuration("1h30m"); // 5400000
formatDuration(90_000); // "1m30s"
```

Units: `w`, `d`, `h`, `m`, `s`, `ms`. Anything else throws a `DurationError`.

### Developing

```sh
npm ci
npm run build && npm run test:unit
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the checks to run before a pull request.

## Documentation

- [`@exampleo-io/core`](packages/core/README.md): the API.

## Current state

- `parseDuration` and `formatDuration` for whole and decimal amounts of `w`, `d`, `h`, `m`, `s`
  and `ms`.
- Not supported: negative durations, months and years, localized output.

## License

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
