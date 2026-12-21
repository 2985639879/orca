import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import type { TaskSourceContext } from '../../../../../shared/work-items/task-source-context'
import { getSettingsFocusedExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import { ipcOrRuntimeTargetForHostId } from '@/runtime/rpc/targets/runtime-client-target'
import { isWindowsRemoteClient } from '@/runtime/windows-remote-client'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { taskSourceRuntimeTarget } from '../../../lib/work-items/task-source-runtime-target'

type DefaultHostSettings = Pick<GlobalSettings, 'activeRuntimeEnvironmentId'> | null | undefined

const UNAVAILABLE_WINDOWS_REMOTE_TARGET: RuntimeClientTarget = {
  kind: 'environment',
  environmentId: ''
}

export function isUnavailableRuntimeClientTarget(target: RuntimeClientTarget): boolean {
  return target.kind === 'environment' && target.environmentId.trim() === ''
}

function readDefaultHost(settings: DefaultHostSettings): RuntimeClientTarget {
  const target = ipcOrRuntimeTargetForHostId(getSettingsFocusedExecutionHostId(settings))
  if (target?.kind === 'environment') {
    return target
  }
  return isWindowsRemoteClient() ? UNAVAILABLE_WINDOWS_REMOTE_TARGET : (target ?? { kind: 'local' })
}

function isAvailableHost(target: RuntimeClientTarget): boolean {
  return !isUnavailableRuntimeClientTarget(target)
}

/**
 * The "Default host for new projects" setting. Only a creation flow with no source row reads it;
 * everything else routes by the resource's owner.
 */
export function defaultCreationHost(settings: DefaultHostSettings): RuntimeClientTarget {
  const target = readDefaultHost(settings)
  if (!isAvailableHost(target)) {
    throw new Error('Pair a Linux Orca server before choosing a project host')
  }
  return target
}

/**
 * Initial host of a row-less source (Linear, Jira) or a settings scope, until the page's own host
 * picker overrides it. Windows remote targets without a paired server are represented explicitly.
 */
export function defaultScopeHost(settings: DefaultHostSettings): RuntimeClientTarget {
  return readDefaultHost(settings)
}

export function tryDefaultScopeHost(settings: DefaultHostSettings): RuntimeClientTarget | null {
  const target = readDefaultHost(settings)
  return isAvailableHost(target) ? target : null
}

/** "No source chosen yet": a row-less source that runs on the default scope host. */
export type DefaultScopeSource = { kind: 'default-scope'; settings: DefaultHostSettings }

export function defaultScopeSource(settings: DefaultHostSettings): DefaultScopeSource {
  return { kind: 'default-scope', settings }
}

/** A row-less source: its task-source context, an explicit host, or the default scope host. */
export type RowLessSource = TaskSourceContext | RuntimeClientTarget | DefaultScopeSource

export function rowLessSourceTarget(source: RowLessSource): RuntimeClientTarget {
  if (source.kind === 'task-source') {
    return taskSourceRuntimeTarget(source)
  }
  return source.kind === 'default-scope' ? readDefaultHost(source.settings) : source
}
