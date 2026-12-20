import { windowsRemoteBlockingSshTargets, windowsRemoteSshTargets } from './windows-remote-startup-steps'
import { restoreSshConnectionsForStartup } from '../../startup/startup-ssh-connection-restore'
import { collectActiveWorkspaceSshTargetIds } from '../../startup/active-workspace-ssh-targets'
import { logRendererStartupDiagnostic } from '../../startup/startup-diagnostics'
import { isOwnedSshTargetId } from '../../../../shared/execution-host/execution-host'
import type { WorkspaceSessionHostRead } from '../../lib/workspace/persistence/workspace-session-host-hydration'
import type { StartupActions } from './startup-actions-selector'
import { useAppStore } from '../../store/index'

export async function restoreStartupSshConnections(args: {
  sessionRead: WorkspaceSessionHostRead
  runtimeHostsPromise: Promise<{ registeredEnvironmentIds?: ReadonlySet<string> }>
  actions: Pick<
    StartupActions,
    | 'setDeferredSshReconnectTargets'
    | 'removeDeferredSshReconnectTarget'
    | 'setSshConnectionState'
  >
}): Promise<void> {
  const connectionIds = windowsRemoteSshTargets(args.sessionRead).filter(
    (targetId) => !isOwnedSshTargetId(targetId)
  )
  if (connectionIds.length === 0) {
    logRendererStartupDiagnostic('ssh-reconnect-skipped', { connectionIds: 0 })
    return
  }
  try {
    const blockingConnectionIds = windowsRemoteBlockingSshTargets(() =>
      collectActiveWorkspaceSshTargetIds(useAppStore.getState())
    )
    const { registeredEnvironmentIds } = await args.runtimeHostsPromise
    await restoreSshConnectionsForStartup({
      connectionIds: [...connectionIds],
      blockingConnectionIds: [...blockingConnectionIds],
      registeredEnvironmentIds,
      setDeferredSshReconnectTargets: args.actions.setDeferredSshReconnectTargets,
      removeDeferredSshReconnectTarget: args.actions.removeDeferredSshReconnectTarget,
      publishSshConnectionState: args.actions.setSshConnectionState
    })
  } catch (err) {
    console.warn('SSH startup reconnect failed:', err)
  }
}
