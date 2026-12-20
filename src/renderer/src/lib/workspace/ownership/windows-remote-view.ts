import type { TopLevelView } from '../../../../../shared/ui-chrome/ui-chrome-types'

/** Remote Linux workspaces still expose these client surfaces on Windows. */
const WINDOWS_REMOTE_VIEWS: ReadonlySet<TopLevelView> = new Set([
  'terminal',
  'settings',
  'tasks',
  'activity',
  'automations',
  'skills',
  'artifacts'
])

export function isWindowsRemoteViewAllowed(view: TopLevelView): boolean {
  return WINDOWS_REMOTE_VIEWS.has(view)
}

export function sanitizeWindowsRemoteView(view: TopLevelView): TopLevelView {
  return isWindowsRemoteViewAllowed(view) ? view : 'terminal'
}
