export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly errors: string[] = [],
    options?: ErrorOptions
  ) {
    super(message, options);
    this.name = "HttpError";
  }
}
