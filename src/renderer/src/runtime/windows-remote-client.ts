import { isWebClientLocation } from '@/app-shell/platform/web-client-location'
import type { RuntimeStatus } from '../../../shared/remote-runtime/session-graph/runtime-session-contracts'

export function isWindowsRemoteClient(): boolean {
  return (
    !isWebClientLocation() &&
    typeof navigator !== 'undefined' &&
    navigator.userAgent.includes('Windows')
  )
}

export function assertWindowsServerIsLinux(status: RuntimeStatus): void {
  if (isWindowsRemoteClient() && status.hostPlatform !== 'linux') {
    throw new Error('Windows client requires a Linux Orca server')
  }
}
