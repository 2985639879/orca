import { isListedRemoteServer } from '../../../../shared/remote-runtime/host-catalog/runtime-environments'
import { isWindowsRemoteClient } from '@/runtime/windows-remote-client'
import { logRendererStartupDiagnostic } from '../../startup/startup-diagnostics'
import { useAppStore } from '../../store/index'
import { getSettingsFocusedExecutionHostId } from '../../../../shared/execution-host/execution-host'
import {
  ipcOrRuntimeTargetForHostId,
  runtimeTargetEnvironmentId
} from '@/runtime/rpc/targets/runtime-client-target'
import type { StartupActions } from './startup-actions-selector'

export async function verifyWindowsRemoteServerId(
  selectedId: string | null | undefined,
  getStatus: (id: string) => Promise<{ hostPlatform?: string }>
): Promise<boolean> {
  if (!selectedId) {
    return false
  }
  try {
    return (await getStatus(selectedId)).hostPlatform === 'linux'
  } catch {
    return false
  }
}

export async function refreshWindowsRemoteStartup(
  isUsableLinuxServer: (environmentId: string) => Promise<boolean>
): Promise<boolean> {
  try {
    const state = useAppStore.getState()
    const environments = (await window.api.runtimeEnvironments.list()).filter(isListedRemoteServer)
    state.setRuntimeEnvironments(environments)
    // The pairing list refresh may have changed the saved id, so re-read after publishing it.
    const currentState = useAppStore.getState()
    const target = ipcOrRuntimeTargetForHostId(
      getSettingsFocusedExecutionHostId(currentState.settings)
    )
    const selected = environments.find(
      (environment) => environment.id === (target ? runtimeTargetEnvironmentId(target) : null)
    )
    if (!selected || !(await isUsableLinuxServer(selected.id))) {
      return false
    }
    await currentState.refreshRuntimeEnvironmentStatus(selected.id, 15_000, { force: true })
    return (
      useAppStore.getState().runtimeStatusByEnvironmentId.get(selected.id)?.status?.hostPlatform ===
      'linux'
    )
  } catch {
    return false
  }
}

export async function verifyRemoteStartupAtBoot(
  selectedId: string | null | undefined
): Promise<boolean> {
  return refreshWindowsRemoteStartup((id) =>
    verifyWindowsRemoteServerId(id ?? selectedId, async (serverId) => {
      const status = await window.api.runtimeEnvironments.getStatus({
        selector: serverId,
        timeoutMs: 15_000,
        force: true
      })
      if (!status.ok) {
        throw new Error(status.error.message)
      }
      return status.result
    })
  )
}

export function finishWindowsRemoteStartup(
  actions: Pick<StartupActions, 'setHydrationSucceeded' | 'setTerminalStartupRestorationReady'>,
  startupStartedAt: number
): boolean {
  if (!isWindowsRemoteClient()) {
    return false
  }
  actions.setHydrationSucceeded(true)
  actions.setTerminalStartupRestorationReady(true)
  logRendererStartupDiagnostic('startup-hydration-done', {
    durationMs: Math.round(performance.now() - startupStartedAt)
  })
  return true
}
