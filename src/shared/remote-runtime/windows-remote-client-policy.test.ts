import { describe, expect, it } from 'vitest'
import {
  assertWindowsRemoteClientHostAllowed,
  isWindowsRemoteClient
} from './windows-remote-client-policy'

describe('Windows remote client host boundary', () => {
  it('refuses local and direct SSH session partitions while admitting runtime partitions', () => {
    expect(isWindowsRemoteClient('win32')).toBe(true)
    expect(() => assertWindowsRemoteClientHostAllowed(null, 'win32')).toThrow()
    expect(() => assertWindowsRemoteClientHostAllowed('local', 'win32')).toThrow()
    expect(() => assertWindowsRemoteClientHostAllowed('ssh:host', 'win32')).toThrow()
    expect(() => assertWindowsRemoteClientHostAllowed('runtime:server', 'win32')).not.toThrow()
    expect(() => assertWindowsRemoteClientHostAllowed(null, 'linux')).not.toThrow()
  })
})
