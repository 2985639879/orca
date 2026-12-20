// @vitest-environment happy-dom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { getDefaultSettings } from '../../../../../../shared/orca-profiles/constants'
import type { AccountsPaneSectionModel } from '../accounts-pane-types'

const credentialStatus = vi.fn().mockResolvedValue({ apiKeyConfigured: false })
const saveApiKey = vi.fn()
const clearApiKey = vi.fn()
const updateSettings = vi.fn()

vi.stubGlobal('api', {
  opencodeGoCredentials: {
    getStatus: credentialStatus,
    saveApiKey,
    clearApiKey
  }
})

import { renderOpenCodeAccountsSection } from './accounts-pane-opencode-section'

function model(overrides: Partial<AccountsPaneSectionModel>): AccountsPaneSectionModel {
  return {
    settings: {
      ...getDefaultSettings('/fixture'),
      opencodeSessionCookie: 'cookie=host-local',
      opencodeWorkspaceId: 'wrk_host_local'
    },
    updateSettings,
    recordFeatureInteraction: vi.fn(),
    recordOpenCodeSettingEdit: vi.fn(),
    openCodeConfigured: false,
    isRemoteAccountScope: false,
    ...overrides
  } as unknown as AccountsPaneSectionModel
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  Reflect.deleteProperty(window, '__ORCA_WEB_CLIENT__')
})

it('edits OpenCode Go credentials only on the local desktop that owns them', async () => {
  const remote = render(
    renderOpenCodeAccountsSection(model({ isRemoteAccountScope: true, openCodeConfigured: true }))
  )
  expect(
    await screen.findByText(
      'Change the OpenCode Go credentials in the desktop app on the computer running Orca.'
    )
  ).toBeTruthy()
  expect(screen.queryByLabelText('OpenCode Go API key')).toBeNull()
  expect(screen.queryByText('OpenCode Go session cookie')).toBeNull()
  expect(screen.queryByText('Workspace ID override')).toBeNull()
  expect(credentialStatus).not.toHaveBeenCalled()
  expect(updateSettings).not.toHaveBeenCalled()
  remote.unmount()

  const pendingUsage = render(renderOpenCodeAccountsSection(model({ isRemoteAccountScope: true })))
  expect(screen.getByText('OpenCode Go')).toBeTruthy()
  pendingUsage.unmount()

  Reflect.set(window, '__ORCA_WEB_CLIENT__', true)
  const web = render(renderOpenCodeAccountsSection(model({})))
  expect(screen.queryByLabelText('OpenCode Go API key')).toBeNull()
  expect(credentialStatus).not.toHaveBeenCalled()
  web.unmount()

  Reflect.deleteProperty(window, '__ORCA_WEB_CLIENT__')
  render(renderOpenCodeAccountsSection(model({})))
  await waitFor(() => expect(credentialStatus).toHaveBeenCalledTimes(1))
  expect(await screen.findByLabelText('OpenCode Go API key')).toBeTruthy()
  expect(screen.getByText('OpenCode Go session cookie')).toBeTruthy()
  expect(screen.getByText('Workspace ID override')).toBeTruthy()
})
