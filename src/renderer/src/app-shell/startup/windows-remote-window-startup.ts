import { appStoreActions } from '@/store/actions'
import { useAppStore } from '@/store/index'
import type { AppState } from '@/store/types'
import {
  timeRendererStartupStep,
  timeRendererStartupSyncStep
} from '../../startup/startup-diagnostics'
import { fetchWorkspaceSessionWithRuntimeHostOwners } from '../../lib/workspace/persistence/workspace-session-host-hydration'
import { collectFolderWorkspaceKeysFromSession } from '../../lib/workspace/persistence/workspace-session-hydration-keys'
import { seedHydratedMainOwnedSessionBaselines } from '../../lib/workspace/persistence/window-layout-copy-state'
import { wslMovedSessionReadApi } from '../../store/repos/wsl-moved-local-session-rows'
import type { WslMovedProject } from '../../../../shared/wsl-move/wsl-moved-project'
import type { PersistedUIState } from '../../../../shared/orca-profiles/persisted-ui-state-types'
import { listRuntimeSessionHostsForStartup } from './startup-runtime-session-hosts'
import { hydratePersistedUIAfterStartupRead } from './startup-ui-hydration'
import { verifyRemoteStartupAtBoot } from './windows-remote-startup'
import { publishWindowsRemoteStartupView } from './windows-remote-startup-view'

let inFlightWindowStartup: Promise<boolean> | null = null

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
  windowApi?: Pick<Window['api'], 'ui' | 'onboarding'>
  listRuntimeSessionHosts?: typeof listRuntimeSessionHostsForStartup
  publishView?: () => void
  dispatchEvent?: (event: Event) => boolean
  loadOnboarding?: () => Promise<unknown>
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

const defaultDependencies: WindowsRemoteWindowStartupDependencies = {
  getState: () => ({
    hydrationSucceeded: useAppStore.getState().hydrationSucceeded,
    windowsRemoteWindowStartupFailed: useAppStore.getState().windowsRemoteWindowStartupFailed,
    settings: useAppStore.getState().settings,
    wslMovedProjects: useAppStore.getState().wslMovedProjects,
    repos: useAppStore.getState().repos,
    setHydrationSucceeded: useAppStore.getState().setHydrationSucceeded,
    setTerminalStartupRestorationReady: useAppStore.getState().setTerminalStartupRestorationReady
  }),
  windowApi: typeof window === 'undefined' ? undefined : window.api,
  listRuntimeSessionHosts: listRuntimeSessionHostsForStartup,
  publishView: publishWindowsRemoteStartupView,
  dispatchEvent: (event) => typeof window !== 'undefined' && window.dispatchEvent(event),
  loadOnboarding: () => window.api.onboarding.get(),
  hydratePersistedUI: hydratePersistedUIAfterStartupRead,
  hydrateSessionStores: ({ actions, sessionRead }) => {
    const sessionHydrationOptions = {
      additionalValidWorkspaceKeys: collectFolderWorkspaceKeysFromSession(sessionRead.session),
      wslMovedChatWorkspaceKeys: [] as string[]
    }
    actions.hydrateWorkspaceSession(sessionRead.session, {
      ...sessionRead,
      ...sessionHydrationOptions
    })
    actions.hydrateTabsSession(sessionRead.session, sessionHydrationOptions)
    actions.hydrateEditorSession(sessionRead.session, sessionHydrationOptions)
    actions.hydrateBrowserSession(sessionRead.session, sessionHydrationOptions)
    seedHydratedMainOwnedSessionBaselines(sessionRead.hydratedMainOwnedSessionsByHost)
  },
  actions: appStoreActions,
  verifyRemoteStartup: verifyRemoteStartupAtBoot,
  prepareTerminalStartupRestoration: () =>
    typeof window === 'undefined'
      ? Promise.resolve()
      : window.api.app.prepareTerminalStartupRestoration(),
  fetchWorkspaceSession: fetchWorkspaceSessionWithRuntimeHostOwners,
  sessionReadApi: (projects) => wslMovedSessionReadApi(projects),
  readStartupState: () => {
    const state = useAppStore.getState()
    return { wslMovedProjects: state.wslMovedProjects, repos: state.repos }
  }
}

function markWindowsRemoteWindowStartupFailed(
  dependencies: WindowsRemoteWindowStartupDependencies
): void {
  if (dependencies.setStartupFailed) {
    dependencies.setStartupFailed()
    return
  }
  useAppStore.setState({ windowsRemoteWindowStartupFailed: true })
}

export function resetWindowsRemoteWindowStartupForTests(): void {
  inFlightWindowStartup = null
  useAppStore.setState({ windowsRemoteWindowStartupFailed: false })
}

export function hydrateWindowsRemoteWindowStartup(
  dependencies: WindowsRemoteWindowStartupDependencies = defaultDependencies
): Promise<boolean> {
  const current = dependencies.getState()
  if (current.hydrationSucceeded) {
    return Promise.resolve(true)
  }
  if (inFlightWindowStartup) {
    return inFlightWindowStartup
  }
  if (current.windowsRemoteWindowStartupFailed) {
    return Promise.resolve(false)
  }
  inFlightWindowStartup = (async () => {
    try {
      const actions = dependencies.actions
      await timeRendererStartupStep('fetch-settings', () =>
        actions.fetchSettings({ deferOwnerWorktreeVisibilityDefaults: true })
      )
      await timeRendererStartupStep('fetch-keybindings', () => actions.fetchKeybindings())
      const activeId = dependencies.getState().settings?.activeRuntimeEnvironmentId
      if (!(await dependencies.verifyRemoteStartup(activeId))) {
        markWindowsRemoteWindowStartupFailed(dependencies)
        return false
      }
      const windowApi = dependencies.windowApi
      dependencies.publishView?.()
      const [persistedUI, startupRuntimeHosts, onboarding] = await Promise.all([
        timeRendererStartupStep(
          'ui-get',
          () => windowApi?.ui.get() ?? Promise.resolve({} as PersistedUIState)
        ),
        (dependencies.listRuntimeSessionHosts ?? listRuntimeSessionHostsForStartup)(),
        timeRendererStartupStep(
          'onboarding-get',
          () =>
            dependencies.loadOnboarding?.() ??
            windowApi?.onboarding.get() ??
            Promise.resolve(undefined)
        )
      ])
      timeRendererStartupSyncStep('hydrate-persisted-ui', () =>
        dependencies.hydratePersistedUI?.({
          persistedUI,
          cancelled: false,
          hydratePersistedUI: actions.hydratePersistedUI
        })
      )
      await timeRendererStartupStep('fetch-repos-local', () =>
        actions.fetchReposForAllHosts({ remoteHosts: undefined })
      )
      await timeRendererStartupStep('repo-catalog-settlement', () =>
        actions.awaitLocalRepoCatalogSettlement()
      )
      await timeRendererStartupStep('fetch-project-groups-local', () =>
        actions.fetchProjectGroupsForAllHosts({ remoteHosts: undefined })
      )
      await timeRendererStartupStep('fetch-folder-workspaces-local', () =>
        actions.fetchFolderWorkspacesForAllHosts({ remoteHosts: undefined })
      )
      const sessionRead = await timeRendererStartupStep('session-get', () => {
        const startupState = dependencies.readStartupState?.()
        if (!startupState) {
          throw new Error('Windows remote startup state unavailable')
        }
        return (dependencies.fetchWorkspaceSession ?? fetchWorkspaceSessionWithRuntimeHostOwners)(
          dependencies.sessionReadApi
            ? dependencies.sessionReadApi(startupState.wslMovedProjects)
            : wslMovedSessionReadApi(startupState.wslMovedProjects),
          startupState.repos,
          startupRuntimeHosts.hostIds,
          startupRuntimeHosts.sshHostIdByRuntimeHostId
        )
      })
      timeRendererStartupSyncStep('hydrate-session-stores', () => {
        dependencies.hydrateSessionStores?.({
          actions,
          sessionRead
        })
      })
      await timeRendererStartupStep('prepare-terminal-startup-restoration', () =>
        dependencies.prepareTerminalStartupRestoration()
      )
      timeRendererStartupSyncStep('visit-timestamp-prune', () => {
        actions.pruneLastVisitedTimestamps()
        actions.seedActiveWorktreeLastVisitedIfMissing()
      })
      ;(dependencies.dispatchEvent ?? ((event) => window.dispatchEvent(event)))(
        new CustomEvent('orca:onboarding-reopened', { detail: onboarding })
      )
      const finalState = dependencies.getState()
      finalState.setHydrationSucceeded(true)
      finalState.setTerminalStartupRestorationReady(true)
      return true
    } catch (error) {
      markWindowsRemoteWindowStartupFailed(dependencies)
      console.error('[startup] Windows remote secondary-window startup failed:', error)
      return false
    } finally {
      inFlightWindowStartup = null
    }
  })()
  return inFlightWindowStartup
}
