export interface ProviderCapabilities {
  auth: boolean
  playback: boolean
  seek: boolean
  volume: boolean
  shuffle: boolean
  repeat: boolean
  queue: boolean
  search: boolean
  deepLinkOnly: boolean
}

export type Capability = Exclude<keyof ProviderCapabilities, 'deepLinkOnly'>

export const fullCapabilities: ProviderCapabilities = {
  auth: true,
  playback: true,
  seek: true,
  volume: true,
  shuffle: true,
  repeat: true,
  queue: true,
  search: true,
  deepLinkOnly: false,
}

export const deepLinkOnlyCapabilities: ProviderCapabilities = {
  auth: false,
  playback: false,
  seek: false,
  volume: false,
  shuffle: false,
  repeat: false,
  queue: false,
  search: true,
  deepLinkOnly: true,
}

export function supports(
  capabilities: ProviderCapabilities,
  capability: Capability
): boolean {
  return capabilities[capability]
}
