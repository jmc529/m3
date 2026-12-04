export const uiCommands = [
  'auth.connect',
  'auth.disconnect',
  'provider.activate',
  'playback.play',
  'playback.pause',
  'playback.toggle',
  'playback.next',
  'playback.previous',
  'playback.seek',
  'playback.setVolume',
  'playback.setShuffle',
  'playback.setRepeat',
  'queue.enqueue',
  'queue.remove',
  'queue.clear',
  'search.query',
] as const

export type UiCommand = (typeof uiCommands)[number]

export const backgroundEvents = [
  'state.snapshot',
  'playback.changed',
  'queue.changed',
  'providers.changed',
  'auth.changed',
  'provider.error',
] as const

export type BackgroundEvent = (typeof backgroundEvents)[number]

export interface CommandEnvelope<T extends UiCommand = UiCommand> {
  type: T
  payload?: unknown
}

export interface EventEnvelope<T extends BackgroundEvent = BackgroundEvent> {
  type: T
  payload?: unknown
}

export function isUiCommand(value: string): value is UiCommand {
  return (uiCommands as readonly string[]).includes(value)
}

export function isBackgroundEvent(value: string): value is BackgroundEvent {
  return (backgroundEvents as readonly string[]).includes(value)
}
