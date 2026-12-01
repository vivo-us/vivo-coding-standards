export class DurationError extends Error {
  constructor(
    message: string,
    readonly input: string
  ) {
    super(message);
    this.name = "DurationError";
  }
}
