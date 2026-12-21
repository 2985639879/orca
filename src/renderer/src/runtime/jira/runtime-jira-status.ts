import { translate } from '@/i18n/i18n'
import type { JiraConnectionStatus } from '../../../../shared/jira/jira-types'
import {
  isUnavailableRuntimeClientTarget,
  rowLessSourceTarget,
  type RowLessSource as RuntimeJiraSettings
} from '../hosts/selection/default-creation-host'
import { jiraStatusForTarget } from './runtime-jira-project-client'

export async function jiraStatus(settings: RuntimeJiraSettings): Promise<JiraConnectionStatus> {
  const target = rowLessSourceTarget(settings)
  if (isUnavailableRuntimeClientTarget(target)) {
    return { connected: false, viewer: null, sites: [], activeSiteId: null }
  }
  return jiraStatusForTarget(target)
}

export function unavailableJiraConnect(): { ok: false; error: string } {
  return {
    ok: false,
    error: translate(
      'auto.runtime.errors.jira.serverRequired',
      'Pair a Linux Orca server before configuring Jira.'
    )
  }
}
