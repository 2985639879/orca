import type { IpcHandleRegistrar } from '../../lazy-ipc-handle-group'
import type { FilesystemHandlerContext } from '../filesystem-handler-context'
import { resolveDesktopAuthorizedPath } from '../access/local-file-access-resolution'
import {
  capturePathExistence,
  validatePathExistenceBatch,
  type PathExistenceResult
} from '../../../../shared/file-access/path-existence-batch'
import { SshHostNotServedError } from '../../../providers/ssh-host-not-served-error'
import { isPathAbsentError } from '../../../filesystem/local-file-io/filesystem-path-containment'
import { guardWslUncPathAccess } from '../../../wsl/filesystem/wsl-unc-access-gate'
import { windowsFsPath } from '../../../wsl/filesystem/wsl-unc-drive-fs-path'
import { statWithoutArchiveLock } from '../../../filesystem/asar-transparent-fs'

export function registerPathExistenceHandlers(
  { store }: FilesystemHandlerContext,
  ipc: IpcHandleRegistrar
): void {
  ipc.handle(
    'fs:pathsExist',
    async (
      _event,
      args: { filePaths: string[]; connectionId?: string }
    ): Promise<PathExistenceResult[]> => {
      validatePathExistenceBatch(args.filePaths)
      if (args.connectionId) {
        throw new SshHostNotServedError(args.connectionId)
      }
      return Promise.all(
        args.filePaths.map((filePath) =>
          capturePathExistence(async () => {
            try {
              await guardWslUncPathAccess(filePath, async () =>
                statWithoutArchiveLock(
                  windowsFsPath(await resolveDesktopAuthorizedPath(filePath, store))
                )
              )
              return true
            } catch (error) {
              if (isPathAbsentError(error)) {
                return false
              }
              throw error
            }
          })
        )
      )
    }
  )
}
