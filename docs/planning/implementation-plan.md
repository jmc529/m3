# M3 Implementation Plan

Status: Draft
Last updated: 2026-12-03

> M3 is the app: Modular Music Manager.

## 1. Goal

Move M3 from a vanilla-JS, Spotify-only extension to a maintainable, modular
music player:

- Svelte for the popup and options UI.
- Vite for development and builds.
- A background-owned pub/sub architecture with typed commands and events.
- Provider adapters so Spotify, Bandcamp, and future services can coexist.
- Tests around domain logic, adapters, and UI components.
- Small reviewable PRs, each with no more than five significant files.

## 2. Working Agreement

- **Git commands are approval-only.** Do not run `git add`, `git commit`,
  `git mv`, `git reset`, `git checkout`, `git status`, `git diff`, etc. without
  explicit approval.
- **Plan before implementation.** Read this document before changing code.
- **One concern per PR.** Do not mix renames, formatting, refactors, and new
  behavior in the same PR.
- **No more than five significant files per PR.** A significant file is a file
  with logic changes. Pure renames and generated lockfiles do not count, but
  they must still be isolated and clearly described.
- **No broad scaffolding.** Do not create the entire target tree in one PR.
  Add only the files needed for the current PR.
- **No silent behavior changes.** If a PR changes user-visible behavior, note it
  in the PR description and update this plan.
- **Ask before adding dependencies or changing architecture.** Prefer the
  smallest tool that solves the current problem.
- **Every PR must pass** `lint`, `test`, and `build` once those scripts exist.
  Runtime PRs also need a manual Firefox smoke check.

Branch naming:

- `fix/...` for bug fixes.
- `chore/...` for mechanical work.
- `build/...` for tooling.
- `refactor/...` for behavior-preserving restructuring.
- `feat/...` for user-visible features.
- `spike/...` for timeboxed investigations that may not merge.
- `test/...` for test/CI-only changes.

Stacked PRs are never allowed.

## 3. Target Architecture

This is the destination, not a single PR.

```text
src/
  core/
    types.ts          # Track, PlaybackState, QueueItem, SearchPage
    capabilities.ts   # ProviderCapabilities, feature flags
    errors.ts         # ProviderError and error codes
    events.ts         # Event names and payload types
    queue.ts          # Queue reducer/model, provider-qualified items
  background/
    index.ts          # Extension entrypoint, wiring only
    bus.ts            # Typed pub/sub event bus
    registry.ts       # Connected provider registry
    coordinator.ts    # Active provider, command routing, queue
    bridge.ts         # runtime.Port bridge to popup/options
    auth/
      pkce.ts         # PKCE helpers
      session.ts      # Token storage, expiry, refresh policy
    providers/
      provider.ts     # MusicProvider interface
      spotify/
        adapter.ts    # Spotify implementation
        client.ts     # Spotify REST client
        auth.ts       # Spotify OAuth
        map.ts        # Spotify -> domain mapping
  popup/
    main.ts
    App.svelte
    stores.ts
    components/
      Player.svelte
      Queue.svelte
      Search.svelte
      TrackRow.svelte
      SeekBar.svelte
      VolumeSlider.svelte
  options/
    main.ts
    App.svelte
    components/
      GeneralTab.svelte
      KeyBindings.svelte
  shared/
    messages.ts       # Typed command/event envelopes
```

Rules:

- Background owns state. The UI never owns playback state.
- Providers never import Svelte, DOM, or popup code.
- UI components receive domain types, not Spotify API objects.
- Provider-specific behavior belongs behind capabilities and adapter methods.

## 4. Domain Contracts

Define these before provider or UI work.

### Core types

```ts
type ProviderId = string

interface Track {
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

interface PlaybackState {
  provider: ProviderId
  track: Track | null
  positionMs: number
  durationMs: number
  isPlaying: boolean
  volume?: number
  shuffle?: boolean
  repeat?: 'off' | 'track' | 'context'
}

interface QueueItem {
  provider: ProviderId
  track: Track
  source?: string
}

interface SearchPage {
  items: Track[]
  nextCursor?: string
}
```

### Capabilities

```ts
interface ProviderCapabilities {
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
```

Unsupported actions must be hidden or disabled in the UI. Do not fake support.

### Errors

```ts
type ProviderErrorCode =
  | 'AUTH_REQUIRED'
  | 'AUTH_EXPIRED'
  | 'PREMIUM_REQUIRED'
  | 'NO_ACTIVE_DEVICE'
  | 'UNSUPPORTED'
  | 'RATE_LIMITED'
  | 'NETWORK'
  | 'PROVIDER_ERROR'
```

`NO_ACTIVE_DEVICE` is a normal state, not an exception. Surface it to the UI.

## 5. Provider Model

The registry tracks connected providers. The coordinator tracks the active
playback provider and routes commands.

- "Signed in" and "active" are separate states.
- Multiple providers may be connected.
- Only one provider is the active playback provider at a time.
- Provider adapters normalize their own API shapes into domain types.
- Cross-provider queueing is designed for from day one via
  `QueueItem.provider`, but seamless cross-provider playback is a later phase.
- If the next queue item belongs to another provider, the coordinator may switch
  providers when that is safe; otherwise fall back to opening the service URL.
- Bandcamp is expected to be search/deep-link only unless access changes.

Provider interface shape:

```ts
interface MusicProvider {
  readonly id: ProviderId
  readonly capabilities: ProviderCapabilities
  connect(): Promise<void>
  disconnect(): Promise<void>
  getStatus(): ProviderStatus
  search?(query: string, cursor?: string): Promise<SearchPage>
  play?(item: QueueItem): Promise<void>
  pause?(): Promise<void>
  resume?(): Promise<void>
  next?(): Promise<void>
  previous?(): Promise<void>
  seek?(positionMs: number): Promise<void>
  setVolume?(percent: number): Promise<void>
  setShuffle?(enabled: boolean): Promise<void>
  setRepeat?(mode: 'off' | 'track' | 'context'): Promise<void>
  getQueue?(): Promise<QueueItem[]>
}
```

## 6. State And Messaging

Two layers:

1. **Background bus:** typed pub/sub inside the background. Providers and the
   coordinator publish events; the bridge subscribes and forwards snapshots.
2. **Extension bridge:** a long-lived `runtime.Port` between background and UI.
   UI sends commands; background pushes events and snapshots.

UI-to-background commands:

- `auth.connect`
- `auth.disconnect`
- `provider.activate`
- `playback.play`
- `playback.pause`
- `playback.toggle`
- `playback.next`
- `playback.previous`
- `playback.seek`
- `playback.setVolume`
- `playback.setShuffle`
- `playback.setRepeat`
- `queue.enqueue`
- `queue.remove`
- `queue.clear`
- `search.query`

Background-to-UI events:

- `state.snapshot`
- `playback.changed`
- `queue.changed`
- `providers.changed`
- `auth.changed`
- `provider.error`

Rules:

- Use request/response only for queries that need an answer.
- Use pub/sub for state.
- Do not poll from the popup.
- Svelte stores mirror bridge snapshots; they do not become a second source of
  truth.

## 7. Authentication And Tokens

- Persist PKCE verifier and OAuth state across background restarts.
- Do not rely on module-level constants for one-time auth state.
- Token expiry: `expireTime = Date.now() + expiresIn * 1000`.
- Treat a token as expired slightly early to avoid edge-of-expiry races.
- On `401`, refresh once and retry once.
- If refresh fails, emit `AUTH_EXPIRED` and require reconnection.
- Preserve an existing refresh token when a refresh response omits a new one.
- Map `403` to a specific error (`PREMIUM_REQUIRED` or `UNSUPPORTED`), not a
  silent no-op.
- Never log access tokens or refresh tokens.

## 8. Polling And Notifications

- Prefer provider push events, such as Spotify's `player_state_changed`.
- If polling is required, one poller lives in the background.
- Poll only while a UI subscriber exists or playback is active.
- Use adaptive intervals and backoff; no one-second background loops.
- Notifications are driven by playback-track-change events.
- Deduplicate notifications by provider and track ID.
- Account for event-page suspension if Manifest V3 is adopted.

## 9. Build And Tooling

- Svelte is the UI framework; Vite is the dev server and bundler.
- Use `@sveltejs/vite-plugin-svelte`.
- Choose between `vite-plugin-web-extension` and WXT in a small spike.
- Build output goes to `dist/`.
- Keep `web-ext` for `run` and `lint`, pointed at `dist/`.
- Add TypeScript incrementally, starting with `src/core`.
- Do not adopt SvelteKit for this extension.

## 10. Testing

- Vitest for unit and integration tests.
- `@testing-library/svelte` for component tests.
- `jsdom` or `happy-dom` for DOM tests.
- `@webext-core/fake-browser` for `browser.*` APIs.
- Mock `fetch` at the adapter boundary.
- Unit tests: formatting, token math, request builders, error mapping, queue
  reducer.
- Contract tests: every provider adapter passes the same shared suite.
- Component tests: Player, Queue, Search, Options.
- Integration tests: background bus + fake provider + bridge.
- Playwright E2E is Chromium-first. Firefox extension testing should use
  `web-ext run`, manual checks, or Selenium/geckodriver. Do not assume Playwright
  Firefox supports loading the extension.

## 11. Manifest V3 Spike

Manifest V3 is a separate investigation, not part of the UI migration.

Questions to answer:

- Can the Spotify Web Playback SDK run under Manifest V3's remote-code rules?
- Does Firefox's event-page background suspend state or audio unexpectedly?
- Where do PKCE state and active playback state live across suspension?
- Do commands and notifications still behave correctly?

Decision gate: if the SDK cannot run reliably, stay on Manifest V2 or use a
bundled SDK/hidden page/offscreen approach where supported. Do not merge the
spike unless the decision is to migrate.

## 12. PR And Branch Plan

| PR  | Branch                        | Scope                                                                                                 | Significant files           | Depends on |
| --- | ----------------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------- | ---------- |
| 0a  | `fix/manifest-entrypoints`    | Fix invalid manifest JSON, background page path, and background script path.                          | 2                           | -          |
| 0b  | `chore/lowercase-file-names`  | Rename first-party source and icon files to lowercase-kebab-case; update references. Mechanical only. | 4 reference files + renames | 0a         |
| 1   | `build/vite-svelte-baseline`  | Add Vite + Svelte build while keeping the existing UI working.                                        | 3                           | 0b         |
| 2   | `refactor/core-contracts`     | Add core domain types, capabilities, error codes, event contracts, and tests.                         | 5                           | 1          |
| 3   | `feat/background-bus`         | Add typed event bus, provider registry skeleton, coordinator skeleton, and tests.                     | 5                           | 2          |
| 4   | `refactor/spotify-auth`       | Extract PKCE/session handling, fix expiry math and refresh-token preservation, add tests.             | 5                           | 3          |
| 5   | `refactor/spotify-provider`   | Extract `MusicProvider`, Spotify adapter/client/mappers, and contract tests.                          | 5                           | 4          |
| 6   | `feat/port-bridge`            | Add typed Port bridge, push snapshots to UI, remove popup polling.                                    | 5                           | 5          |
| 7   | `feat/svelte-popup-shell`     | Add Svelte popup entry and shell against the bridge.                                                  | 5                           | 6          |
| 8   | `feat/svelte-player`          | Port player UI and controls to Svelte components with tests.                                          | 5                           | 7          |
| 9   | `feat/svelte-queue-search`    | Port queue and search UI with tests.                                                                  | 5                           | 7          |
| 10  | `feat/svelte-options`         | Port options UI to Svelte with tests.                                                                 | 5                           | 6          |
| 11  | `feat/notifications-commands` | Notifications and keyboard commands driven by provider events.                                        | 4                           | 6          |
| 12  | `test/ci-hardening`           | Add Vitest config, browser mocks, CI workflow, and missing coverage.                                  | 5                           | ongoing    |
| 13  | `spike/manifest-v3`           | Manifest V3 feasibility spike and decision document.                                                  | 3                           | 1          |
| 14  | `feat/provider-<name>`        | Add a second provider after API access is confirmed.                                                  | 5                           | 5          |

Notes:

- PR 0a and 0b are intentionally separate: one fixes loading, the other is a
  mechanical rename.
- PR 0b may touch more than five files because renames are mechanical. It must
  contain no logic changes and must list the rename mapping in the PR.
- Do not create the full target directory tree until the PR that needs it.
- Keep the old UI working until the corresponding Svelte component has tests.

## 13. Definition Of Done

Every PR:

- Scope matches its branch and this plan.
- No more than five significant files.
- Tests added or updated for logic changes.
- `lint`, `test`, and `build` pass.
- Manual Firefox smoke check for runtime changes.
- No new console errors.
- PR description lists significant files and any deviations from this plan.

## 14. Known Bugs To Fix Along The Way

These are existing issues, not reasons to expand unrelated PRs.

- `manifest.json` has a trailing comma and references paths with incorrect
  casing.
- `background/background.html` loads `./Background.js` instead of
  `./background.js`.
- Token expiry mixes seconds and milliseconds.
- Refresh-token handling can erase a valid refresh token.
- Webplayer request bodies are not serialized as JSON for several commands.
- `playTrack` treats a track URI as a context URI.
- `getState` never resolves on HTTP 204.
- The SDK `ready` handler reads `access_token` from an event that provides
  `device_id`.
- Popup and background both poll every second.
- Popup click listeners accumulate when the track changes.
- `defaultOptions` overwrites saved options on every install/update.

## 15. Open Decisions

- `vite-plugin-web-extension` vs WXT.
- Svelte 5 vs Svelte 4. Default to Svelte 5 unless a required tool is not ready.
- TypeScript: adopted for `src/core` and tests with strict checking. Legacy
  runtime files remain JavaScript until their migration PR.
- Manifest V3 go/no-go after the spike.
- Which second provider has realistic API access.
- Cross-provider queue behavior: switch active provider vs deep-link fallback.
- Whether multiple providers may ever play simultaneously. Default assumption:
  no; one active playback provider.

## 16. Reference Rules

Before changing code:

1. Read this document.
2. Confirm the current PR scope and branch.
3. List the significant files it expects to change.
4. Ask before running git commands.
5. Ask before adding dependencies, changing architecture, or creating more files
   than the current PR needs.
6. Stop and report if the requested change cannot fit within five significant
   files, then propose a split.
