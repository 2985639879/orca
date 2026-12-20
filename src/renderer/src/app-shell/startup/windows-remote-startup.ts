import { useAppStore } from '@/store/index'
import { isListedRemoteServer } from '../../../../shared/remote-runtime/host-catalog/runtime-environments'
import { assertWindowsServerIsLinux } from '@/runtime/windows-remote-client'
import { unwrapRuntimeRpcResult } from '@/runtime/rpc/calls/runtime-rpc-result'

export async function verifyWindowsRemoteStartup(): Promise<boolean> {
  const environments = (await window.api.runtimeEnvironments.list()).filter(isListedRemoteServer)
  useAppStore.getState().setRuntimeEnvironments(environments)
  const selected = environments.find(
    (environment) => environment.id === useAppStore.getState().settings?.activeRuntimeEnvironmentId
  )
  if (!selected) {
    return false
  }
  try {
    assertWindowsServerIsLinux(
      unwrapRuntimeRpcResult(
        await window.api.runtimeEnvironments.getStatus({
          selector: selected.id,
          timeoutMs: 15_000,
          force: true
        })
      )
    )
    return await useAppStore.getState().refreshRuntimeEnvironmentStatus(selected.id)
  } catch {
    return false
  }
}
