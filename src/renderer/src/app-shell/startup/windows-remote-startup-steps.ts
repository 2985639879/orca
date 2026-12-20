import { isWindowsRemoteClient } from '@/runtime/windows-remote-client'
import type { ExecutionHostId } from '../../../../shared/execution-host/execution-host'
import type { StartupActions } from './startup-actions-selector'
import type { WorkspaceSessionHostRead } from '../../lib/workspace/persistence/workspace-session-host-hydration'
import { finishWindowsRemoteStartup } from './windows-remote-startup'

export function windowsRemoteTerminalSnapshotCapabilitiesEnabled(): boolean {
  return !isWindowsRemoteClient()
}

export function windowsRemoteLocalChatsEnabled(): boolean {
  return !isWindowsRemoteClient()
}

export function windowsRemoteSshTargets(read: WorkspaceSessionHostRead): readonly string[] {
  return isWindowsRemoteClient() ? [] : (read.session.activeConnectionIdsAtShutdown ?? [])
}

export function windowsRemoteBlockingSshTargets(
  collect: () => readonly string[]
): readonly string[] {
  return isWindowsRemoteClient() ? [] : collect()
}

export function windowsRemoteLocalBrowserProfile(
  actions: Pick<StartupActions, 'fetchBrowserSessionProfiles'>,
  localHostId: ExecutionHostId
): void {
  if (!isWindowsRemoteClient()) {
    void actions.fetchBrowserSessionProfiles(localHostId)
  }
}

export function windowsRemoteCatalogOptions(): { remoteHosts: undefined | 'skip' } {
  return { remoteHosts: isWindowsRemoteClient() ? undefined : 'skip' }
}

export function startWindowsRemoteLocalCatalogPrerequisites(args: {
  fetchWslMovedProjects: () => Promise<unknown>
  seedReposFromHostCatalogSnapshots: () => Promise<void>
}): { wslMoved: Promise<unknown>; hostCatalogSeed: Promise<void> } {
  if (isWindowsRemoteClient()) {
    return { wslMoved: Promise.resolve([]), hostCatalogSeed: Promise.resolve() }
  }
  return {
    wslMoved: args.fetchWslMovedProjects(),
    hostCatalogSeed: args.seedReposFromHostCatalogSnapshots()
  }
}

export { finishWindowsRemoteStartup }
