import { runtimeHostConnectionStateForEntry } from '../../../../../shared/remote-runtime/host-status/runtime-host-connection-state'
import { isWindowsRemoteClient } from '@/runtime/windows-remote-client'
import { clearRuntimeCompatibilityCache } from '@/runtime/rpc/compatibility/runtime-compatibility-cache'
import { bumpProviderRuntimeSessionGeneration } from '@/runtime/hosts/observations/provider-runtime-context'
import type { RuntimeStatus } from '../../../../../shared/remote-runtime/session-graph/runtime-session-contracts'
import { unwrapRuntimeRpcResult } from '@/runtime/rpc/calls/runtime-rpc-result'
import { assertWindowsServerIsLinux } from '@/runtime/windows-remote-client'
import { assertRuntimeStatusCompatible } from '@/runtime/rpc/compatibility/runtime-protocol-compat'
import { markRuntimeEnvironmentCompatible } from '@/runtime/rpc/compatibility/runtime-compatibility-cache'
import type { AppState } from '../../types'

type GetState = () => Pick<AppState, 'runtimeStatusByEnvironmentId' | 'settings'>
type SetState = (update: Partial<Pick<AppState, 'settings'>>) => void

export async function shouldSwitchDisconnectedWindowsServer(args: {
  get: GetState
  set: SetState
  shouldPublish: () => boolean
  nextId: string | null
  previousId: string | null
}): Promise<boolean> {
  const { get, set, shouldPublish, nextId, previousId } = args
  if (
    !isWindowsRemoteClient() ||
    !previousId ||
    !nextId ||
    previousId === nextId ||
    runtimeHostConnectionStateForEntry(get().runtimeStatusByEnvironmentId.get(previousId)) ===
      'connected'
  ) {
    return false
  }
  clearRuntimeCompatibilityCache(nextId)
  await verifyReachable(nextId)
  if (!shouldPublish()) {
    return true
  }
  const nextSettings = await window.api.settings.setActiveRuntimeEnvironmentPreference({
    environmentId: nextId
  })
  bumpProviderRuntimeSessionGeneration()
  set({
    settings:
      nextSettings ??
      (get().settings ? { ...get().settings!, activeRuntimeEnvironmentId: nextId } : null)
  })
  return true
}

async function verifyReachable(environmentId: string): Promise<RuntimeStatus> {
  const response = await window.api.runtimeEnvironments.getStatus({
    selector: environmentId,
    timeoutMs: 15_000,
    force: true
  })
  const status = unwrapRuntimeRpcResult<RuntimeStatus>(response)
  assertWindowsServerIsLinux(status)
  assertRuntimeStatusCompatible(status)
  markRuntimeEnvironmentCompatible(environmentId, status)
  return status
}
