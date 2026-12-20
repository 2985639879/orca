import { publishTerminalViewAttributesAtAppStart } from '../../components/terminal-pane/appearance/terminal-view-attributes-startup'
import { getSystemPrefersDark } from '../../lib/terminal/appearance/terminal-theme'
import { useAppStore } from '../../store/index'

export function publishWindowsRemoteStartupView(): void {
  publishTerminalViewAttributesAtAppStart(
    useAppStore.getState().settings,
    getSystemPrefersDark()
  )
}
