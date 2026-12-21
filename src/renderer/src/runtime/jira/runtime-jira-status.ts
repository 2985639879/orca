import { translate } from '@/i18n/i18n'
import type { JiraConnectionStatus } from '../../../../shared/jira/jira-types'
import type { RuntimeClientTarget } from '../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { isUnavailableRuntimeClientTarget } from '../hosts/selection/unavailable-runtime-client-target'
import { jiraStatusForTarget } from './runtime-jira-project-client'

export async function jiraStatus(target: RuntimeClientTarget): Promise<JiraConnectionStatus> {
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
