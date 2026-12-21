import { isAgentConvertibleImagePath } from '../../../../shared/native-chat/input/composer/agent-inline-image-types'
import {
  openLocalRegularFile,
  readLocalFileBounded
} from '../../../filesystem/local-file-io/local-regular-file-read'
import { resolveLocalFileRequestPath } from '../access/local-file-access-resolution'
import type { IpcHandleRegistrar } from '../../lazy-ipc-handle-group'
import type { FilesystemHandlerContext } from '../filesystem-handler-context'

const CONVERTED_IMAGE_MAX_BYTES = 64 * 1024 * 1024

export function registerConvertedImageSourceHandler(
  { store }: FilesystemHandlerContext,
  ipc: IpcHandleRegistrar
): void {
  ipc.handle(
    'fs:readConvertedImageSource',
    async (_event, args: { filePath: string }): Promise<Uint8Array> => {
      if (
        !args ||
        typeof args.filePath !== 'string' ||
        !isAgentConvertibleImagePath(args.filePath)
      ) {
        throw new Error('Not a convertible chat image')
      }
      const filePath = await resolveLocalFileRequestPath(
        args.filePath,
        { kind: 'user-file' },
        store
      )
      const { handle, stats } = await openLocalRegularFile(filePath)
      try {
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
