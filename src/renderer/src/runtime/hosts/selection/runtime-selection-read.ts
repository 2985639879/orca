import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'

/** Stable policy read shared by startup, gates, and settings-side scope resolution. */
export function selectedRuntimeEnvironmentId(
  settings: Pick<GlobalSettings, 'activeRuntimeEnvironmentId'> | null | undefined
): string | null {
  return settings?.activeRuntimeEnvironmentId?.trim() || null
}
