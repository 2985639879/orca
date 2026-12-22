import { afterEach, expect, it, vi } from 'vitest'
import { EventEmitter } from 'node:events'
import { ipcMain } from 'electron'
import { createBackendRuntimeForwarder } from './backend-runtime-forwarding'
import type * as AppWindowRegistry from '../../window/app-window-registry'

vi.mock('electron', () => {
  const handlers = new Map<string, (event: unknown, args: unknown) => unknown>()
  return {
    ipcMain: {
      handle: (channel: string, handler: (event: unknown, args: unknown) => unknown) =>
        handlers.set(channel, handler),
      removeHandler: (channel: string) => handlers.delete(channel),
      removeAllListeners: () => undefined,
      on: () => undefined,
      getHandler: (channel: string) => handlers.get(channel)
    }
  }
})
vi.mock('../../window/app-window-registry', async (importOriginal) => ({
  ...(await importOriginal<typeof AppWindowRegistry>()),
  windowOfSender: () => undefined
}))
vi.mock('../../backend-desktop/backend-supervisor-state', () => ({
  backendRoleMessages: () => ({ disconnected: 'disconnected' })
}))

const getHandler = () => {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: The mocked ipcMain above implements getHandler with this signature; production ipcMain is never accessed here.
  const main = ipcMain as typeof ipcMain & {
    getHandler: (channel: string) => (event: unknown, args: unknown) => Promise<unknown>
  }
  return main.getHandler('runtime:call')
}
const sender = Object.assign(new EventEmitter(), {
  id: 874,
  mainFrame: { id: 1 },
  isDestroyed: () => false
})
const event = { sender, senderFrame: sender.mainFrame }
const backend = {
  callRuntimeControl: vi.fn(async () => ({ id: 'desktop-ipc', ok: true, result: true }))
}

afterEach(() => {
  vi.restoreAllMocks()
  backend.callRuntimeControl.mockClear()
})

it('never dispatches a local runtime RPC despite a renderer-supplied remote id', async () => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue('win32')
  const forwarder = createBackendRuntimeForwarder(backend)
  forwarder.register()
  await expect(
    getHandler()(event, {
      method: 'terminal.send',
      params: { runtimeEnvironmentId: 'paired-server', terminalId: 'local', input: 'whoami' }
    })
  ).rejects.toThrow('Local runtime RPC')
  expect(backend.callRuntimeControl).not.toHaveBeenCalled()
  forwarder.dispose()
})

it('retains the local runtime dispatcher on other platforms', async () => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue('linux')
  const forwarder = createBackendRuntimeForwarder(backend)
  forwarder.register()
  await expect(getHandler()(event, { method: 'status.get' })).resolves.toMatchObject({ ok: true })
  expect(backend.callRuntimeControl).toHaveBeenCalledTimes(1)
  forwarder.dispose()
})
