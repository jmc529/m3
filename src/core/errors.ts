export const providerErrorCodes = [
  'AUTH_REQUIRED',
  'AUTH_EXPIRED',
  'PREMIUM_REQUIRED',
  'NO_ACTIVE_DEVICE',
  'UNSUPPORTED',
  'RATE_LIMITED',
  'NETWORK',
  'PROVIDER_ERROR',
] as const

export type ProviderErrorCode = (typeof providerErrorCodes)[number]

export class ProviderError extends Error {
  readonly code: ProviderErrorCode
  readonly cause?: unknown

  constructor(code: ProviderErrorCode, message: string, options?: { cause?: unknown }) {
    super(message)
    this.name = 'ProviderError'
    this.code = code
    this.cause = options?.cause
  }
}

export function isProviderError(error: unknown): error is ProviderError {
  return error instanceof ProviderError
}
