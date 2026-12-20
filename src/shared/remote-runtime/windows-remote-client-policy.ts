export function isWindowsRemoteClient(platform: NodeJS.Platform = process.platform): boolean {
  return platform === 'win32'
}

export function assertWindowsRemoteClientHostAllowed(
  hostId: string | null | undefined,
  platform: NodeJS.Platform = process.platform
): void {
  if (isWindowsRemoteClient(platform) && !hostId?.startsWith('runtime:')) {
    throw new Error('Windows client requires a paired remote Orca server')
  }
}

export function assertLocalRuntimeAllowed(platform: NodeJS.Platform = process.platform): void {
  if (isWindowsRemoteClient(platform)) {
    throw new Error('Local runtime is disabled on the Windows remote client')
  }
}

/**
 * Client-side file bytes that are only staged or streamed to a paired remote server. Every other
 * `fs:` channel reads or writes this computer.
 */
const RUNTIME_UPLOAD_CLIENT_CHANNELS =
  /^fs:(?:stageExternalPathsForRuntimeUpload|uploadExternalFileToRuntime|abortAgentSessionAttachmentUpload)$/

/** Rooted at this computer: native folders, processes, terminals, local catalogs, and local SSH/WSL hosts. */
const LOCAL_EXECUTION_IPC_CHANNELS = new RegExp(
  `^(?:${[
      'plugins:',
      'repos:',
      'projects:',
      'folderWorkspaces:',
      'projectGroups:',
      'projectHostSetups:',
      'ephemeralVm:',
      'terminal:',
      'terminalPreview:',
      'ssh:(?!internal:)',
      'legacyRelayBridge:',
      'workspaceCleanup:',
      'workspaceSpace:',
      'wsl:',
      'wslMove:',
      'wslMoveOrchestrator:',
      'wslDriveProject:',
      'wslDriveUnc:',
      'wslHosts:',
      'pty:',
      'fs:',
      'fileWatch:',
      'git:',
      'speech:',
      'computerUsePermissions:',
      'emulator:',
      'preflight:',
      'mobile:',
      'shell:pick',
      'shell:openPath',
      'shell:openInFileManager',
      'shell:openInExternalEditor',
      'shell:openFilePath',
      'shell:openFileUri',
      'shell:pathsExist',
      'shell:pathExists',
      'shell:confirmUncHostAccess',
      'app:pick',
      'app:openPath',
      'app:trashPath',
      'pwsh:',
      'gitBash:'
    ].join('|')})`
)

/** Native product boundary for entry points that create, inspect, or execute on this computer. */
export function assertWindowsRemoteExecutionChannelAllowed(
  channel: string,
  platform: NodeJS.Platform = process.platform
): void {
  if (
    isWindowsRemoteClient(platform) &&
    LOCAL_EXECUTION_IPC_CHANNELS.test(channel) &&
    !RUNTIME_UPLOAD_CLIENT_CHANNELS.test(channel)
  ) {
    throw new Error(`Local execution IPC (${channel}) is disabled on the Windows remote client`)
  }
}

/** Local RPC and subscriptions only: remote environments are transported through a separate API. */
export function assertWindowsRemoteRuntimeIpcAllowed(
  args: {
    method: string
    params?: unknown
  },
  platform: NodeJS.Platform = process.platform
): void {
  if (!isWindowsRemoteClient(platform)) {
    return
  }
  const environmentId =
    args.params && typeof args.params === 'object' && 'runtimeEnvironmentId' in args.params
      ? args.params.runtimeEnvironmentId
      : null
  if (typeof environmentId !== 'string' || !environmentId.trim()) {
    throw new Error(`Local runtime RPC (${args.method}) is disabled on the Windows remote client`)
  }
}
