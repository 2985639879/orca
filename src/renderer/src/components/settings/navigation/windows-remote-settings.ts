import { isWindowsRemoteClient } from '@/runtime/windows-remote-client'

export const WINDOWS_REMOTE_SETTINGS_SECTIONS = ['appearance', 'shortcuts', 'servers'] as const

export function isWindowsRemoteSettingsSection(sectionId: string): boolean {
  return WINDOWS_REMOTE_SETTINGS_SECTIONS.some((id) => id === sectionId)
}

export function visibleWindowsSettingsSection(
  sectionId: string,
  sections: readonly { id: string }[]
): string {
  if (!isWindowsRemoteClient()) {
    return sectionId
  }
  if (sections.some((section) => section.id === sectionId)) {
    return sectionId
  }
  return sections.find((section) => section.id === 'servers')?.id ?? sections[0]?.id ?? 'servers'
}
