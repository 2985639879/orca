import { mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import type { IpcMainInvokeEvent, WebContents } from 'electron'
import type { IpcHandleListener, IpcHandleRegistrar } from '../../lazy-ipc-handle-group'
import type { FilesystemHandlerContext } from '../filesystem-handler-context'

vi.mock('../../../../shared/remote-runtime/windows-remote-client-policy', () => ({
  isWindowsRemoteClient: () => true
}))
vi.mock('../../../window/app-window-registry', () => ({
  isFullTrustWindowSender: () => true
}))
vi.mock('../../renderer-requests/renderer-lifetime-abort', () => ({
  abortWhenRendererGone: () => ({ signal: new AbortController().signal, dispose: () => undefined })
}))
vi.mock('../access/local-file-access-resolution', () => ({
  resolveLocalFileRequestPath: async (filePath: string) => filePath
}))

const { registerConvertibleImageSourceSelections, registerConvertedImageSourceHandler } =
  await import('./filesystem-converted-image-source-handler')
const handlers = new Map<string, IpcHandleListener>()
const ipc: IpcHandleRegistrar = { handle: (channel, listener) => handlers.set(channel, listener) }
// oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: This test replaces path resolution and the handler never reads the stub store.
registerConvertedImageSourceHandler({ store: {} } as FilesystemHandlerContext, ipc)
const directory = await mkdtemp(join(tmpdir(), 'converted-source-test-'))
const selected = join(directory, 'selected.heic')
const privateFile = join(directory, 'private.heic')
const linked = join(directory, 'linked.heic')
// oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: The mocked trust check and lifetime use no WebContents methods; grants use only sender.id.
const sender = { id: 987654 } as WebContents
// oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: The mocked trust check and lifetime use no WebContents methods; grants use only sender.id.
const otherSender = { id: 987655 } as WebContents
const read = (source: WebContents, filePath: string): unknown => {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: This registered handler reads only event.sender; the stub supplies that property.
  const event = { sender: source } as IpcMainInvokeEvent
  return handlers.get('fs:readConvertedImageSource')?.(event, { filePath })
}

beforeAll(async () => {
  await writeFile(selected, 'selected HEIC')
  await writeFile(privateFile, 'private HEIC')
  await symlink(privateFile, linked)
})
afterAll(async () => rm(directory, { recursive: true, force: true }))

it('requires a picker grant and refuses arbitrary files and symlinks', async () => {
  await expect(read(sender, privateFile)).rejects.toThrow('No active')
  await registerConvertibleImageSourceSelections(sender, [linked])
  await expect(read(sender, linked)).rejects.toThrow('No active')
})

it('binds a selected HEIC to its sender and consumes its grant once', async () => {
  await registerConvertibleImageSourceSelections(sender, [selected])
  await expect(read(otherSender, selected)).rejects.toThrow('No active')
  await expect(read(sender, selected)).resolves.toEqual(
    new Uint8Array(Buffer.from('selected HEIC'))
  )
  await expect(read(sender, selected)).rejects.toThrow('No active')
})

it('rejects a replaced selection before reading', async () => {
  await registerConvertibleImageSourceSelections(sender, [selected])
  await rm(selected)
  await writeFile(selected, 'replacement')
  await expect(read(sender, selected)).rejects.toThrow('changed after selection')
})
