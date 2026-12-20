// @vitest-environment happy-dom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { getDefaultSettings } from '../../../../../../shared/orca-profiles/constants'

const runtimeCall = vi.fn()

vi.mock('@/runtime/rpc/calls/runtime-rpc-call', () => ({
  callRuntimeRpc: (...args: unknown[]) => runtimeCall(...args)
}))

import { useUsageHostSettings } from './use-usage-host-settings'

const SETTINGS = getDefaultSettings('/fixture')

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

it('writes only the usage keys an older remote host reported', async () => {
  runtimeCall.mockImplementation(async (_target: unknown, method: string) => {
    if (method === 'settings.get') {
      return { settings: { minimaxGroupId: 'g-1' } }
    }
    if (method === 'settings.update') {
      return { settings: { minimaxGroupId: 'g-2', zcodePlanSite: 'bigmodel' } }
    }
    throw new Error(`Unexpected RPC ${method}`)
  })
  const updateLocalSettings = vi.fn()
  const { result } = renderHook(() =>
    useUsageHostSettings(
      { kind: 'environment', environmentId: 'older-host' },
      'Older Host',
      true,
      SETTINGS,
      updateLocalSettings
    )
  )

  await waitFor(() => expect(result.current.settings).not.toBeNull())
  await act(() => result.current.update({ minimaxEndpoint: 'cn', minimaxGroupId: 'g-2' }))

  expect(runtimeCall).toHaveBeenLastCalledWith(
    { kind: 'environment', environmentId: 'older-host' },
    'settings.update',
    { minimaxGroupId: 'g-2' },
    expect.any(Object)
  )
  expect(updateLocalSettings).not.toHaveBeenCalled()
})

it('sends no strict write when the host reported none of the usage keys', async () => {
  runtimeCall.mockResolvedValue({ settings: { branchPrefix: 'git-username' } })
  const { result } = renderHook(() =>
    useUsageHostSettings(
      { kind: 'environment', environmentId: 'minimal-host' },
      'Minimal Host',
      true,
      SETTINGS,
      vi.fn()
    )
  )

  await waitFor(() => expect(result.current.settings).not.toBeNull())
  await act(() => result.current.update({ zcodePlanSite: 'bigmodel' }))

  expect(runtimeCall).toHaveBeenCalledTimes(1)
  expect(runtimeCall.mock.calls[0][1]).toBe('settings.get')
})

it('keeps local usage settings on this computer', async () => {
  const updateLocalSettings = vi.fn()
  const { result } = renderHook(() =>
    useUsageHostSettings({ kind: 'local' }, null, false, SETTINGS, updateLocalSettings)
  )

  expect(result.current.settings?.minimaxEndpoint).toBe('overseas')
  await act(() => result.current.update({ minimaxEndpoint: 'cn' }))

  expect(runtimeCall).not.toHaveBeenCalled()
  expect(updateLocalSettings).toHaveBeenCalledWith({ minimaxEndpoint: 'cn' })
})
