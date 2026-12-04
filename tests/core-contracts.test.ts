import { describe, expect, it } from 'vitest'

import {
  deepLinkOnlyCapabilities,
  fullCapabilities,
  supports,
  type Capability,
} from '../src/core/capabilities'
import {
  isProviderError,
  ProviderError,
  providerErrorCodes,
} from '../src/core/errors'
import {
  backgroundEvents,
  isBackgroundEvent,
  isUiCommand,
  uiCommands,
} from '../src/core/events'

describe('provider capabilities', () => {
  it('reports every capability for a full provider', () => {
    const capabilities: Capability[] = [
      'auth',
      'playback',
      'seek',
      'volume',
      'shuffle',
      'repeat',
      'queue',
      'search',
    ]

    expect(capabilities.filter((capability) => !supports(fullCapabilities, capability))).toEqual([])
  })

  it('only supports search for a deep-link-only provider', () => {
    expect(supports(deepLinkOnlyCapabilities, 'search')).toBe(true)
    expect(supports(deepLinkOnlyCapabilities, 'playback')).toBe(false)
    expect(supports(deepLinkOnlyCapabilities, 'queue')).toBe(false)
  })
})

describe('provider errors', () => {
  it('uses unique error codes', () => {
    expect(new Set(providerErrorCodes).size).toBe(providerErrorCodes.length)
  })

  it('preserves the code, message, and cause', () => {
    const cause = new Error('network down')
    const error = new ProviderError('NETWORK', 'Spotify is unreachable', { cause })

    expect(error).toBeInstanceOf(Error)
    expect(error).toBeInstanceOf(ProviderError)
    expect(error.code).toBe('NETWORK')
    expect(error.message).toBe('Spotify is unreachable')
    expect(error.cause).toBe(cause)
    expect(isProviderError(error)).toBe(true)
    expect(isProviderError(cause)).toBe(false)
  })
})

describe('command and event contracts', () => {
  it('does not contain duplicate command or event names', () => {
    expect(new Set(uiCommands).size).toBe(uiCommands.length)
    expect(new Set(backgroundEvents).size).toBe(backgroundEvents.length)
  })

  it('classifies command and event names', () => {
    expect(isUiCommand('playback.next')).toBe(true)
    expect(isUiCommand('state.snapshot')).toBe(false)
    expect(isBackgroundEvent('state.snapshot')).toBe(true)
    expect(isBackgroundEvent('playback.next')).toBe(false)
  })
})
