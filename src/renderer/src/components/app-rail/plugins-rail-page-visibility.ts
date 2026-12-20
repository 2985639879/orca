import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import { isWebClientLocation } from '@/app-shell/platform/web-client-location'
import { isWindowsRemoteClient } from '@/runtime/windows-remote-client'

type PluginsEntrySettings = Partial<Pick<GlobalSettings, 'showPluginsButton'>> | null

/** Off until checked in the rail's "…" menu; plugins are desktop-only, like Settings > Plugins. */
export function shouldShowPluginsRailPage(
  settings: PluginsEntrySettings | undefined,
  webClient = isWebClientLocation()
): boolean {
  return settings?.showPluginsButton === true && !webClient && !isWindowsRemoteClient()
}
