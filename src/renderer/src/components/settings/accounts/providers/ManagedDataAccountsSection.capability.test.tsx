// @vitest-environment happy-dom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { DATA_ACCOUNT_RUNTIME_CAPABILITY } from '../../../../../../shared/remote-runtime/protocol/account-runtime-capabilities'

const supportsCapability = vi.fn<(environmentId: string, capability: string) => Promise<boolean>>()
const runtimeCall = vi.fn()

vi.mock('@/runtime/rpc/compatibility/runtime-capability-proof', () => ({
  runtimeEnvironmentSupportsCapability: (environmentId: string, capability: string) =>
    supportsCapability(environmentId, capability)
}))
vi.mock('@/runtime/rpc/calls/runtime-rpc-call', () => ({
  callRuntimeRpc: (...args: unknown[]) => runtimeCall(...args)
}))

import { ManagedDataAccountsSection } from './ManagedDataAccountsSection'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

it('reads only the owning host when its managed-data capability is advertised', async () => {
  supportsCapability.mockImplementation(
    async (environmentId, capability) =>
      environmentId === 'supported' && capability === DATA_ACCOUNT_RUNTIME_CAPABILITY
  )
  runtimeCall.mockResolvedValue({ opencode: { accounts: [], activeAccountId: null } })

  const unsupported = render(
    <ManagedDataAccountsSection
      provider="opencode"
      target={{ kind: 'environment', environmentId: 'older' }}
    />
  )
  expect(screen.getByText('Checking this Orca server…')).toBeTruthy()
  await screen.findByText('Update this Orca server to manage its data accounts.')
  expect(runtimeCall).not.toHaveBeenCalled()
  unsupported.unmount()

  render(
    <ManagedDataAccountsSection
      provider="opencode"
      target={{ kind: 'environment', environmentId: 'supported' }}
    />
  )
  await waitFor(() => expect(runtimeCall).toHaveBeenCalled())
  expect(runtimeCall.mock.calls[0][0]).toEqual({ kind: 'environment', environmentId: 'supported' })
  expect(runtimeCall.mock.calls[0][1]).toBe('accounts.listData')
})
