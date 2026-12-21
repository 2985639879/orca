import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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

function dependencies(args: { state: Record<string, unknown>; verify?: boolean }) {
  const api = {
    ui: { get: vi.fn(async () => ({}) as never) },
    onboarding: { get: vi.fn(async () => ({}) as never) }
  }
  return {
    getState: () => args.state as never,
    setStartupFailed: () => {
      args.state.windowsRemoteWindowStartupFailed = true
    },
    windowApi: api as never,
    listRuntimeSessionHosts: vi.fn(async () => ({
      hostIds: [],
      sshHostIdByRuntimeHostId: new Map()
    })),
    publishView: vi.fn(),
    dispatchEvent: vi.fn(() => true),
    loadOnboarding: vi.fn(async () => ({})),
    hydratePersistedUI: vi.fn(),
    hydrateSessionStores: vi.fn(),
    actions: mocks.actions as never,
    verifyRemoteStartup: vi.fn(async () => args.verify !== false),
    prepareTerminalStartupRestoration: vi.fn(async () => {}),
    fetchWorkspaceSession: vi.fn(async () => ({
      session: {},
      runtimeHostIdByWorkspaceSessionKey: {},
      hydratedMainOwnedSessionsByHost: {}
    })) as never,
    sessionReadApi: vi.fn(() => ({ get: async () => ({}) as never })),
    readStartupState: vi.fn(() => ({ wslMovedProjects: [], repos: [] }))
  }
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
    const state = { hydrationSucceeded: false, windowsRemoteWindowStartupFailed: false }
    const deps = dependencies({ state, verify: false })

    await expect(hydrateWindowsRemoteWindowStartup(deps)).resolves.toBe(false)
    await expect(hydrateWindowsRemoteWindowStartup(dependencies({ state }))).resolves.toBe(false)
    expect(state.windowsRemoteWindowStartupFailed).toBe(true)
    expect(deps.verifyRemoteStartup).toHaveBeenCalledTimes(1)
    expect(deps.publishView).not.toHaveBeenCalled()
  })

  it('hydrates a secondary window to completion once verification succeeds', async () => {
    const state = {
      hydrationSucceeded: false,
      windowsRemoteWindowStartupFailed: false,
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
