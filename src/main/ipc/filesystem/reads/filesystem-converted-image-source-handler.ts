import { randomUUID } from 'node:crypto'
import { isFullTrustWindowSender } from '../../../window/app-window-registry'
import { isAbsolute, resolve } from 'node:path'
import { lstat, realpath } from '../../../filesystem/asar-transparent-fs'
import type { WebContents } from 'electron'
import { isWindowsRemoteClient } from '../../../../shared/remote-runtime/windows-remote-client-policy'
import { abortWhenRendererGone } from '../../renderer-requests/renderer-lifetime-abort'
import { isAgentConvertibleImagePath } from '../../../../shared/native-chat/input/composer/agent-inline-image-types'
import {
  openLocalRegularFile,
  readLocalFileBounded
} from '../../../filesystem/local-file-io/local-regular-file-read'
import { resolveLocalFileRequestPath } from '../access/local-file-access-resolution'
import type { IpcHandleRegistrar } from '../../lazy-ipc-handle-group'
import type { FilesystemHandlerContext } from '../filesystem-handler-context'

const CONVERTED_IMAGE_MAX_BYTES = 64 * 1024 * 1024
const SOURCE_TTL_MS = 2 * 60 * 1000
type SourceGrant = {
  filePath: string
  realPath: string
  device: number
  inode: number
  expiresAt: number
}
const grantsBySender = new Map<number, Map<string, SourceGrant>>()

export async function registerConvertibleImageSourceSelections(
  sender: WebContents,
  paths: readonly string[]
): Promise<void> {
  if (!isWindowsRemoteClient() || !isFullTrustWindowSender(sender)) {
    return
  }
  let grants = grantsBySender.get(sender.id)
  if (!grants) {
    grants = new Map()
    grantsBySender.set(sender.id, grants)
    const lifetime = abortWhenRendererGone(sender)
    lifetime.signal.addEventListener(
      'abort',
      () => {
        grantsBySender.delete(sender.id)
        lifetime.dispose()
      },
      { once: true }
    )
  }
  const now = Date.now()
  for (const [token, grant] of grants) {
    if (grant.expiresAt <= now) {
      grants.delete(token)
    }
  }
  for (const filePath of paths) {
    if (!isAbsolute(filePath) || !isAgentConvertibleImagePath(filePath)) {
      continue
    }
    try {
      const stats = await lstat(filePath)
      if (!stats.isFile() || stats.size > CONVERTED_IMAGE_MAX_BYTES) {
        continue
      }
      const realPath = await realpath(filePath)
      if (resolve(realPath) !== resolve(filePath)) {
        continue
      }
      grants.set(randomUUID(), {
        filePath,
        realPath,
        device: stats.dev,
        inode: stats.ino,
        expiresAt: now + SOURCE_TTL_MS
      })
    } catch {
      continue
    }
  }
}

export function claimConvertibleImageSource(senderId: number, filePath: string): SourceGrant {
  const grants = grantsBySender.get(senderId)
  for (const [token, grant] of grants ?? []) {
    if (grant.filePath !== filePath) {
      continue
    }
    grants?.delete(token)
    if (grant.expiresAt > Date.now()) {
      return grant
    }
  }
  throw new Error('No active converted image source grant')
}

export function registerConvertedImageSourceHandler(
  { store }: FilesystemHandlerContext,
  ipc: IpcHandleRegistrar
): void {
  ipc.handle(
    'fs:readConvertedImageSource',
    async (event, args: { filePath: string }): Promise<Uint8Array> => {
      if (
        !args ||
        typeof args.filePath !== 'string' ||
        !isAgentConvertibleImagePath(args.filePath)
      ) {
        throw new Error('Not a convertible chat image')
      }
      if (isWindowsRemoteClient() && !isFullTrustWindowSender(event.sender)) {
        throw new Error('Converted image source must come from a full app window')
      }
      const grant = isWindowsRemoteClient()
        ? claimConvertibleImageSource(event.sender.id, args.filePath)
        : null
      const filePath = await resolveLocalFileRequestPath(
        args.filePath,
        { kind: 'user-file' },
        store
      )
      const { handle, stats } = await openLocalRegularFile(filePath)
      try {
        if (grant) {
          const actual = await realpath(filePath)
          if (
            actual !== grant.realPath ||
            stats.dev !== grant.device ||
            stats.ino !== grant.inode
          ) {
            throw new Error('Converted image source changed after selection')
          }
        }
        if (stats.size > CONVERTED_IMAGE_MAX_BYTES) {
          throw new Error('Image file is too large')
        }
        return new Uint8Array(
          await readLocalFileBounded(handle, CONVERTED_IMAGE_MAX_BYTES, stats.size)
        )
      } finally {
        await handle.close()
      }
    }
  )
}
