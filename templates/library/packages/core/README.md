# @exampleo-io/core

Parse and format human-readable durations.

```sh
npm install @exampleo-io/core
```

## API

### `parseDuration(input: string): number`

Parses `"1h30m"`, `"90s"`, `"1.5d"` or `"250ms"` into milliseconds. Parts are written without
spaces, largest or smallest first. Throws `DurationError` for an empty string, an unknown unit or a
stray character.

### `formatDuration(ms: number): string`

Formats a non-negative whole number of milliseconds as the shortest string `parseDuration` reads
back: `formatDuration(5_400_000) === "1h30m"`, `formatDuration(0) === "0s"`.

### `DurationError`

Thrown by both functions. `input` holds the value that was rejected.

## License

Apache-2.0.
