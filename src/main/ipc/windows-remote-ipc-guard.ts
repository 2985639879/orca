import type { IpcHandleListener, IpcHandleRegistrar } from './lazy-ipc-handle-group'
import { assertWindowsRemoteExecutionChannelAllowed } from '../../shared/remote-runtime/windows-remote-client-policy'

/**
 * Call-time policy on an arbitrary registrar: handlers still register on every platform, but this
 * computer's execution channels refuse invocations on the Windows remote client.
 */
export function windowsRemoteGuardedRegistrar(registrar: IpcHandleRegistrar): IpcHandleRegistrar {
  return {
    handle: (channel, listener) =>
      registrar.handle(channel, (event, ...args) => {
        assertWindowsRemoteExecutionChannelAllowed(channel)
        return listener(event, ...args)
      })
  }
}

/** Same policy for direct `ipcMain.handle`/`on` registrations. */
export function windowsRemoteGuardedHandle(channel: string): void {
  assertWindowsRemoteExecutionChannelAllowed(channel)
}

export type { IpcHandleListener }
