import { isWindowsRemoteClient } from '@/runtime/windows-remote-client'
import { isWindowsRemoteSettingsSection } from './windows-remote-settings'
import { buildSettingsSearchResults } from './settings-search-results'
import { getGeneralWorkspaceSearchDescriptors } from '../general/general-search'
import { getGeneralEditorSearchDescriptors } from '../editor/general-editor-search'
import { GENERAL_SUB_PAGE_ENTRY_ANCHORS } from '../general/general-setting-anchors'
import { getGeneralSubPageTitle } from '../general/general-sub-pages'
import { translate } from '@/i18n/i18n'
import type { SettingsNavSection } from './settings-navigation-types'

/** Hidden Windows panes are not searchable, and its page rows keep only client presentation panes. */
export function visibleWindowsNavigationSections(
  sections: readonly SettingsNavSection[]
): SettingsNavSection[] {
  if (!isWindowsRemoteClient()) {
    return [...sections]
  }
  return sections.filter((section) => isWindowsRemoteSettingsSection(section.id))
}

export function settingsNavigationSearchCandidates(sections: readonly SettingsNavSection[]) {
  if (isWindowsRemoteClient()) {
    return buildSettingsSearchResults(visibleWindowsNavigationSections(sections), () => undefined)
  }
  // General sub-page rows carry anchors in descriptors, not in their search entries.
  const generalAnchorByTitle = new Map<string, string>([
    ...[...getGeneralWorkspaceSearchDescriptors(), ...getGeneralEditorSearchDescriptors()].map(
      (descriptor) => [descriptor.entry.title, descriptor.sectionId] as const
    ),
    ...GENERAL_SUB_PAGE_ENTRY_ANCHORS.map(
      ([page, anchor]) => [getGeneralSubPageTitle(page, translate), anchor] as const
    )
  ])
  return buildSettingsSearchResults(sections, (section, entry) =>
    section.id === 'general' ? generalAnchorByTitle.get(entry.title) : undefined
  )
}
