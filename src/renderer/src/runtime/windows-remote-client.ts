import { isWebClientLocation } from '@/app-shell/platform/web-client-location'
import type { RuntimeStatus } from '../../../shared/remote-runtime/session-graph/runtime-session-contracts'
import { isWindowsRemoteClient as isWindowsRemotePlatform } from '../../../shared/remote-runtime/windows-remote-client-policy'

/**
 * The Electron preload reports the real main-process platform; the user agent is only a fallback
 * for renderer-only harnesses. A web client served from Windows is not a Windows desktop client.
 */
export function isWindowsRemoteClient(): boolean {
  if (isWebClientLocation()) {
    return false
  }
  if (typeof window !== 'undefined') {
    try {
      const platform = window.api?.platform?.get?.()?.platform
      if (platform) {
        return isWindowsRemotePlatform(platform)
      }
    } catch {
      // Fall through to the user agent when the preload bridge is unavailable.
    }
  }
  return typeof navigator !== 'undefined' && navigator.userAgent.includes('Windows')
}

export function assertWindowsServerIsLinux(status: RuntimeStatus): void {
  if (isWindowsRemoteClient() && status.hostPlatform !== 'linux') {
    throw new Error('Windows client requires a Linux Orca server')
  }
}
