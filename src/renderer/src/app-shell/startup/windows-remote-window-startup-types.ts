import type { AppState } from '@/store/types'
import type { OnboardingState } from '../../../../shared/onboarding/onboarding-state-types'
import type { PersistedUIState } from '../../../../shared/orca-profiles/persisted-ui-state-types'
import type { WslMovedProject } from '../../../../shared/wsl-move/wsl-moved-project'
import type { fetchWorkspaceSessionWithRuntimeHostOwners } from '../../lib/workspace/persistence/workspace-session-host-hydration'
import type { listRuntimeSessionHostsForStartup } from './startup-runtime-session-hosts'

export type WindowsRemoteWindowStartupState = Pick<
  AppState,
  | 'hydrationSucceeded'
  | 'windowsRemoteWindowStartupFailed'
  | 'settings'
  | 'wslMovedProjects'
  | 'repos'
  | 'setHydrationSucceeded'
  | 'setTerminalStartupRestorationReady'
>

export type WindowsRemoteWindowStartupDependencies = {
  getState: () => WindowsRemoteWindowStartupState
  setStartupFailed?: () => void
  windowApi?: {
    ui: { get: () => Promise<PersistedUIState> }
    onboarding: { get: () => Promise<OnboardingState> }
  }
  listRuntimeSessionHosts?: typeof listRuntimeSessionHostsForStartup
  publishView?: () => void
  dispatchEvent?: (event: Event) => boolean
  loadOnboarding?: () => Promise<OnboardingState>
  hydratePersistedUI?: (args: {
    persistedUI: PersistedUIState
    cancelled: false
    hydratePersistedUI: (persistedUI: PersistedUIState) => void
  }) => boolean | void
  hydrateSessionStores?: (args: {
    actions: WindowsRemoteWindowStartupDependencies['actions']
    sessionRead: Awaited<ReturnType<typeof fetchWorkspaceSessionWithRuntimeHostOwners>>
  }) => void
  actions: Pick<
    AppState,
    | 'fetchSettings'
    | 'fetchKeybindings'
    | 'hydratePersistedUI'
    | 'fetchReposForAllHosts'
    | 'awaitLocalRepoCatalogSettlement'
    | 'fetchProjectGroupsForAllHosts'
    | 'fetchFolderWorkspacesForAllHosts'
    | 'hydrateWorkspaceSession'
    | 'hydrateTabsSession'
    | 'hydrateEditorSession'
    | 'hydrateBrowserSession'
    | 'pruneLastVisitedTimestamps'
    | 'seedActiveWorktreeLastVisitedIfMissing'
  >
  verifyRemoteStartup: (selectedId: string | null | undefined) => Promise<boolean>
  prepareTerminalStartupRestoration: () => Promise<void>
  fetchWorkspaceSession?: typeof fetchWorkspaceSessionWithRuntimeHostOwners
  sessionReadApi?: (
    projects: readonly WslMovedProject[]
  ) => Parameters<typeof fetchWorkspaceSessionWithRuntimeHostOwners>[0]
  readStartupState?: () => {
    wslMovedProjects: AppState['wslMovedProjects']
    repos: AppState['repos']
  }
}
