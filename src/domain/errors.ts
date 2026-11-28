export type ErrorCode = 'INVALID_INPUT' | 'UNAUTHORIZED' | 'NOT_FOUND' | 'EMAIL_CONFLICT';

export class ApplicationError extends Error {
  constructor(public readonly code: ErrorCode) {
    super(code);
  }
}
