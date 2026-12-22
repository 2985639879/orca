import { describe, expect, it } from 'vitest'
import {
  assertWindowsRemoteClientHostAllowed,
  assertWindowsRemoteExecutionChannelAllowed,
  assertWindowsRemoteRuntimeIpcAllowed,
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

  it('refuses this computer IPC while allowing only remote staging, preview, and conversion channels', () => {
    for (const channel of [
      'repos:add',
      'repos:pickFolders',
      'projects:create',
      'ssh:connect',
      'wsl:list',
      'wslMove:distroRegistrations',
      'pty:create',
      'workspaceCleanup:run',
      'plugins:list',
      'nativeChat:readSession',
      'nativeChat:resolveGrokTranscriptPath',
      'nativeChat:conversationNameFailureOutput',
      'nativeChat:subscribe',
      'nativeChat:unsubscribe',
      'localhostWorktreeLabels:register'
    ]) {
      expect(() => assertWindowsRemoteExecutionChannelAllowed(channel, 'win32')).toThrow(channel)
      expect(() => assertWindowsRemoteExecutionChannelAllowed(channel, 'linux')).not.toThrow()
    }
    for (const channel of [
      'shell:pickAttachments',
      'fs:uploadPathsToAgentSessionAttachments',
      'fs:abortAgentSessionAttachmentUpload',
      'fs:stageExternalPathsForRuntimeUpload',
      'fs:uploadExternalFileToRuntime',
      'fs:grantRuntimeFilePreview',
      'fs:readPreviewRange',
      'fs:readConvertedImageSource',
      'fs:saveConvertedImage',
      'fs:discardConvertedImages'
    ]) {
      expect(() => assertWindowsRemoteExecutionChannelAllowed(channel, 'win32')).not.toThrow(
        channel
      )
    }
    for (const channel of [
      'fs:stat',
      'fs:pathExists',
      'fs:pathsExist',
      'fs:readFile',
      'fs:readFileChunk',
      'fs:readDir',
      'fs:writeFile',
      'fs:deletePath',
      'fs:resolveDroppedPathsForAgent'
    ]) {
      expect(() => assertWindowsRemoteExecutionChannelAllowed(channel, 'win32')).toThrow(channel)
    }
    expect(() => assertWindowsRemoteExecutionChannelAllowed('runtime:call', 'win32')).not.toThrow()
  })

  it('refuses local runtime RPC on Windows while admitting a paired remote environment', () => {
    expect(() =>
      assertWindowsRemoteRuntimeIpcAllowed({ method: 'terminal.list' }, 'win32')
    ).toThrow()
    expect(() =>
      assertWindowsRemoteRuntimeIpcAllowed(
        { method: 'terminal.list', params: { runtimeEnvironmentId: ' ' } },
        'win32'
      )
    ).toThrow()
    expect(() =>
      assertWindowsRemoteRuntimeIpcAllowed(
        { method: 'terminal.list', params: { runtimeEnvironmentId: 'server-1' } },
        'win32'
      )
    ).not.toThrow()
    expect(() =>
      assertWindowsRemoteRuntimeIpcAllowed({ method: 'terminal.list' }, 'linux')
    ).not.toThrow()
  })
})
