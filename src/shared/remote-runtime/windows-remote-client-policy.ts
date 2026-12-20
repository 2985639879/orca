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
