export type ProviderId = string

export type RepeatMode = 'off' | 'track' | 'context'

export type ProviderStatus = 'disconnected' | 'connected'

export interface Track {
  provider: ProviderId
  id: string
  uri: string
  title: string
  artist: string
  album: string
  artworkUrl?: string
  durationMs: number
  externalUrl?: string
  artistUrl?: string
  albumUrl?: string
}

export interface PlaybackState {
  provider: ProviderId
  track: Track | null
  positionMs: number
  durationMs: number
  isPlaying: boolean
  volume?: number
  shuffle?: boolean
  repeat?: RepeatMode
}

export interface QueueItem {
  provider: ProviderId
  track: Track
  source?: string
}

export interface SearchPage {
  items: Track[]
  nextCursor?: string
}
