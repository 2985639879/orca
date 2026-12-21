import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'

export const UNAVAILABLE_WINDOWS_REMOTE_TARGET: RuntimeClientTarget = {
  kind: 'environment',
  environmentId: ''
}

export function isUnavailableRuntimeClientTarget(target: RuntimeClientTarget): boolean {
  return target.kind === 'environment' && target.environmentId.trim() === ''
}
