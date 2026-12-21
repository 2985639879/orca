import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getDefaultOnboardingState } from '../../../../shared/onboarding/onboarding-defaults'
import {
  getDefaultUIState,
  getDefaultWorkspaceSession
} from '../../../../shared/orca-profiles/constants'
import type { AppState } from '@/store/types'
import type { fetchWorkspaceSessionWithRuntimeHostOwners } from '../../lib/workspace/persistence/workspace-session-host-hydration'
import type { WindowsRemoteWindowStartupDependencies } from './windows-remote-window-startup'

const mocks = vi.hoisted(() => ({
  getState: vi.fn(),
  setState: vi.fn(),
  actions: {
    fetchSettings: vi.fn(async () => {}),
    fetchKeybindings: vi.fn(async () => {}),
    hydratePersistedUI: vi.fn(),
    fetchReposForAllHosts: vi.fn(async () => {}),
    awaitLocalRepoCatalogSettlement: vi.fn(async () => {}),
    fetchProjectGroupsForAllHosts: vi.fn(async () => {}),
    fetchFolderWorkspacesForAllHosts: vi.fn(async () => {}),
    hydrateWorkspaceSession: vi.fn(),
    hydrateTabsSession: vi.fn(),
    hydrateEditorSession: vi.fn(),
    hydrateBrowserSession: vi.fn(),
    pruneLastVisitedTimestamps: vi.fn(),
    seedActiveWorktreeLastVisitedIfMissing: vi.fn()
  }
}))

vi.mock('@/store/actions', () => ({ appStoreActions: mocks.actions }))
vi.mock('../../startup/startup-diagnostics', () => ({
  timeRendererStartupStep: (_event: string, operation: () => Promise<unknown>) => operation(),
  timeRendererStartupSyncStep: (_event: string, operation: () => unknown) => operation()
}))
vi.mock('@/store/index', () => ({
  useAppStore: {
    getState: () => mocks.getState(),
    setState: (update: Record<string, unknown>) => mocks.setState(update)
  }
}))

import {
  hydrateWindowsRemoteWindowStartup,
  resetWindowsRemoteWindowStartupForTests
} from './windows-remote-window-startup'

type TestState = {
  hydrationSucceeded: boolean
  windowsRemoteWindowStartupFailed: boolean
  settings: AppState['settings']
  wslMovedProjects: AppState['wslMovedProjects']
  repos: AppState['repos']
  setHydrationSucceeded: AppState['setHydrationSucceeded']
  setTerminalStartupRestorationReady: AppState['setTerminalStartupRestorationReady']
}

function dependencies(args: { state: TestState; verify?: boolean }) {
  const api: WindowsRemoteWindowStartupDependencies['windowApi'] = {
    ui: { get: vi.fn(async () => getDefaultUIState()) },
    onboarding: { get: vi.fn(async () => getDefaultOnboardingState()) }
  }
  const sessionRead: Awaited<ReturnType<typeof fetchWorkspaceSessionWithRuntimeHostOwners>> = {
    session: getDefaultWorkspaceSession(),
    runtimeHostIdByWorkspaceSessionKey: {},
    contestedHostWorkspaceSessions: {},
    contestedPrimaryHostBySessionKey: {},
    hydratedRuntimeSessionHostIds: [],
    hydratedMainOwnedSessionsByHost: {}
  }
  const sessionReadApi: NonNullable<
    WindowsRemoteWindowStartupDependencies['sessionReadApi']
  > = () => ({
    get: vi.fn(async () => getDefaultWorkspaceSession())
  })
  const actions: WindowsRemoteWindowStartupDependencies['actions'] = {
    fetchSettings: mocks.actions.fetchSettings,
    fetchKeybindings: mocks.actions.fetchKeybindings,
    hydratePersistedUI: mocks.actions.hydratePersistedUI,
    fetchReposForAllHosts: mocks.actions.fetchReposForAllHosts,
    awaitLocalRepoCatalogSettlement: mocks.actions.awaitLocalRepoCatalogSettlement,
    fetchProjectGroupsForAllHosts: mocks.actions.fetchProjectGroupsForAllHosts,
    fetchFolderWorkspacesForAllHosts: mocks.actions.fetchFolderWorkspacesForAllHosts,
    hydrateWorkspaceSession: mocks.actions.hydrateWorkspaceSession,
    hydrateTabsSession: mocks.actions.hydrateTabsSession,
    hydrateEditorSession: mocks.actions.hydrateEditorSession,
    hydrateBrowserSession: mocks.actions.hydrateBrowserSession,
    pruneLastVisitedTimestamps: mocks.actions.pruneLastVisitedTimestamps,
    seedActiveWorktreeLastVisitedIfMissing: mocks.actions.seedActiveWorktreeLastVisitedIfMissing
  }
  const deps = {
    getState: () => args.state,
    setStartupFailed: () => {
      args.state.windowsRemoteWindowStartupFailed = true
    },
    windowApi: api,
    listRuntimeSessionHosts: vi.fn(async () => ({
      hostIds: [],
      sshHostIdByRuntimeHostId: new Map()
    })),
    publishView: vi.fn(),
    dispatchEvent: vi.fn(() => true),
    loadOnboarding: vi.fn(async () => getDefaultOnboardingState()),
    hydratePersistedUI: vi.fn(),
    hydrateSessionStores: vi.fn(),
    actions,
    verifyRemoteStartup: vi.fn(async () => args.verify !== false),
    prepareTerminalStartupRestoration: vi.fn(async () => {}),
    fetchWorkspaceSession: vi.fn(async () => sessionRead),
    sessionReadApi,
    readStartupState: vi.fn(() => ({ wslMovedProjects: [], repos: [] }))
  } satisfies WindowsRemoteWindowStartupDependencies
  return deps
}

describe('Windows remote secondary-window startup', () => {
  beforeEach(() => {
    mocks.getState.mockReturnValue({
      windowsRemoteWindowStartupFailed: false
    })
    mocks.setState.mockImplementation(() => {})
    resetWindowsRemoteWindowStartupForTests()
    vi.clearAllMocks()
  })

  afterEach(() => {
    resetWindowsRemoteWindowStartupForTests()
  })

  it('stops after a failed verification without allowing the gate to reload continuously', async () => {
    const state: TestState = {
      hydrationSucceeded: false,
      windowsRemoteWindowStartupFailed: false,
      settings: null,
      wslMovedProjects: [],
      repos: [],
      setHydrationSucceeded: vi.fn(),
      setTerminalStartupRestorationReady: vi.fn()
    }
    const deps = dependencies({ state, verify: false })

    await expect(hydrateWindowsRemoteWindowStartup(deps)).resolves.toBe(false)
    await expect(hydrateWindowsRemoteWindowStartup(dependencies({ state }))).resolves.toBe(false)
    expect(state.windowsRemoteWindowStartupFailed).toBe(true)
    expect(deps.verifyRemoteStartup).toHaveBeenCalledTimes(1)
    expect(deps.publishView).not.toHaveBeenCalled()
  })

  it('hydrates a secondary window to completion once verification succeeds', async () => {
    const state: TestState = {
      hydrationSucceeded: false,
      windowsRemoteWindowStartupFailed: false,
      settings: null,
      wslMovedProjects: [],
      repos: [],
      setHydrationSucceeded: vi.fn((value: boolean) => {
        state.hydrationSucceeded = value
      }),
      setTerminalStartupRestorationReady: vi.fn()
    }
    const deps = dependencies({ state, verify: true })

    await expect(hydrateWindowsRemoteWindowStartup(deps)).resolves.toBe(true)
    expect(state.hydrationSucceeded).toBe(true)
    expect(state.setTerminalStartupRestorationReady).toHaveBeenCalledWith(true)
    expect(deps.prepareTerminalStartupRestoration).toHaveBeenCalledTimes(1)
    expect(deps.hydrateSessionStores).toHaveBeenCalledTimes(1)
  })
})
