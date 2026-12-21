import { useEffect, useRef, useState } from 'react'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { appStoreActions } from '@/store/actions'
import { RuntimeHostAccessForm } from '@/components/runtime-access/RuntimeHostAccessForm'
import type { RuntimeHostAccessFailure } from '@/components/runtime-access/RuntimeHostAccessFailureAlert'
import { defaultServerNameForAccessLink } from '../../../shared/remote-runtime/host-catalog/runtime-host-default-name'
import { isListedRemoteServer } from '../../../shared/remote-runtime/host-catalog/runtime-environments'
import { runtimeHostConnectionStateForEntry } from '../../../shared/remote-runtime/host-status/runtime-host-connection-state'
import { isWindowsRemoteClient } from '@/runtime/windows-remote-client'
import { isMainWindow } from '@/lib/workspace/ownership/window-ownership-client'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/store/index'
import { useTranslate } from '@/i18n/use-translate'
import { hydrateWindowsRemoteWindowStartup } from './startup/windows-remote-window-startup'
import { RuntimeEnvironmentsPane } from '@/components/settings/runtime-environments/catalog/RuntimeEnvironmentsPane'
import { RuntimeServersPageProvider } from '@/components/settings/runtime-environments/runtime-servers-page-context'

export function WindowsRemoteGate({ children }: { children: React.ReactNode }): React.JSX.Element {
  const settings = useAppStoreKey('settings')
  const id = settings?.activeRuntimeEnvironmentId
  const servers = useAppStoreKey('runtimeEnvironments').filter(isListedRemoteServer)
  const statuses = useAppStoreKey('runtimeStatusByEnvironmentId')
  const [loaded, setLoaded] = useState(false)
  const [name, setName] = useState('')
  const [accessLink, setAccessLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<RuntimeHostAccessFailure | null>(null)
  const [pairing, setPairing] = useState(false)
  const [error, setError] = useState('')
  const [restarting, setRestarting] = useState(false)
  const [repairServers, setRepairServers] = useState(false)
  const attemptRef = useRef(0)
  const t = useTranslate()
  const hydrated = useAppStoreKey('hydrationSucceeded')
  const startupFailed = useAppStoreKey('windowsRemoteWindowStartupFailed')
  const active = servers.find((server) => server.id === id)
  const connected = Boolean(
    active &&
    loaded &&
    statuses.get(active.id)?.status?.hostPlatform === 'linux' &&
    runtimeHostConnectionStateForEntry(statuses.get(active.id)) === 'connected'
  )

  useEffect(() => {
    let cancelled = false
    setLoaded(false)
    void window.api.runtimeEnvironments
      .list()
      .then((servers) => {
        if (!cancelled) {
          appStoreActions.setRuntimeEnvironments(servers.filter(isListedRemoteServer))
          setLoaded(true)
          if (id) {
            void appStoreActions.refreshRuntimeEnvironmentStatus(id)
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError(
            t(
              'windowsRemoteGate.serverListError',
              'Could not load paired servers. Retry to repair the connection.'
            )
          )
          setLoaded(true)
        }
      })
    return () => {
      cancelled = true
    }
  }, [id, t])

  useEffect(() => {
    if (!connected || hydrated || startupFailed || !isWindowsRemoteClient() || isMainWindow()) {
      return
    }
    void hydrateWindowsRemoteWindowStartup()
  }, [connected, hydrated, startupFailed])

  if (connected && hydrated) {
    return <>{children}</>
  }

  if (repairServers) {
    return (
      <div className="flex min-h-screen items-start justify-center overflow-y-auto scrollbar-sleek bg-background p-6">
        <div className="w-full max-w-2xl space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-lg font-semibold">
              {t('windowsRemoteGate.title', 'Connect to a Linux Orca server')}
            </h1>
            <Button variant="outline" onClick={() => setRepairServers(false)}>
              {t('windowsRemoteGate.backToConnect', 'Back to server gate')}
            </Button>
          </div>
          <RuntimeServersPageProvider>
            {settings ? (
              <RuntimeEnvironmentsPane
                settings={settings}
                setActiveRuntimeEnvironmentPreference={
                  appStoreActions.setActiveRuntimeEnvironmentPreference
                }
                allowLocalRuntime={false}
              />
            ) : null}
          </RuntimeServersPageProvider>
        </div>
      </div>
    )
  }

  const connect = async (serverId: string, attempt: number): Promise<boolean> => {
    try {
      const response = await window.api.runtimeEnvironments.getStatus({
        selector: serverId,
        timeoutMs: 15_000,
        force: true
      })
      if (attempt !== attemptRef.current) {
        return false
      }
      if (!response.ok || response.result.hostPlatform !== 'linux') {
        setError(
          t(
            'windowsRemoteGate.unsupportedServer',
            'Only Linux Orca servers are supported. Verify the server and try again.'
          )
        )
        return false
      }
      const previousId = useAppStore.getState().settings?.activeRuntimeEnvironmentId
      if (!(await appStoreActions.setActiveRuntimeEnvironmentPreference(serverId))) {
        throw new Error('unreachable')
      }
      if (!(await appStoreActions.refreshRuntimeEnvironmentStatus(serverId))) {
        throw new Error('unreachable')
      }
      if (attempt !== attemptRef.current) {
        return false
      }
      setError('')
      if (previousId !== serverId) {
        setRestarting(true)
        window.location.reload()
      } else {
        setRestarting(false)
      }
      return true
    } catch {
      if (attempt === attemptRef.current) {
        setError(
          t(
            'windowsRemoteGate.connectError',
            'Server unavailable. Check its connection or re-pair.'
          )
        )
      }
      return false
    } finally {
      if (attempt === attemptRef.current) {
        setBusy(false)
      }
    }
  }

  const connectServer = async (serverId: string): Promise<boolean> => {
    const attempt = ++attemptRef.current
    setBusy(true)
    return connect(serverId, attempt)
  }

  const pair = async (allowLoopback: boolean): Promise<void> => {
    const attempt = ++attemptRef.current
    setBusy(true)
    setFailure(null)
    try {
      const result = await window.api.runtimeEnvironments.verifyAndAddFromPairingCode({
        name: name.trim() || defaultServerNameForAccessLink(accessLink, servers),
        pairingCode: accessLink.trim(),
        allowLoopback
      })
      if (attempt !== attemptRef.current) {
        return
      }
      if (!result.ok) {
        setFailure(result)
        setBusy(false)
        return
      }
      appStoreActions.setRuntimeEnvironments(
        (await window.api.runtimeEnvironments.list()).filter(isListedRemoteServer)
      )
      if (attempt !== attemptRef.current) {
        return
      }
      if (await connect(result.environment.id, attempt)) {
        setPairing(false)
      }
    } catch {
      if (attempt === attemptRef.current) {
        setError(
          t(
            'windowsRemoteGate.pairError',
            'Could not connect to this server. Check its access link and try again.'
          )
        )
      }
    } finally {
      if (attempt === attemptRef.current) {
        setBusy(false)
      }
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-md space-y-5 rounded-lg border border-border bg-card p-6">
        <h1 className="text-lg font-semibold">
          {t('windowsRemoteGate.title', 'Connect to a Linux Orca server')}
        </h1>
        <p className="text-sm text-muted-foreground">
          {active
            ? t(
                'windowsRemoteGate.unavailable',
                'The server is unavailable. Reconnect or pair another server to continue.'
              )
            : t(
                'windowsRemoteGate.intro',
                'Pair a server to start working. This client does not run projects locally.'
              )}
        </p>
        {error && <p className="text-sm text-destructive">{error}</p>}
        {(!loaded || restarting) && (
          <p className="text-sm text-muted-foreground">
            {restarting
              ? t('windowsRemoteGate.loadingWorkspace', 'Loading server workspace…')
              : t('windowsRemoteGate.loadingServers', 'Loading servers…')}
          </p>
        )}
        {loaded &&
          !pairing &&
          servers.map((server) => (
            <Button
              key={server.id}
              variant="outline"
              className="w-full"
              disabled={busy}
              onClick={() => void connectServer(server.id)}
            >
              {t('windowsRemoteGate.connect', '{{name}} · Connect', { name: server.name })}
            </Button>
          ))}
        {loaded && !pairing && (
          <Button onClick={() => setPairing(true)}>
            {t('windowsRemoteGate.pair', 'Pair or repair server')}
          </Button>
        )}
        {loaded && !pairing && (
          <Button variant="outline" onClick={() => setRepairServers(true)}>
            {t('windowsRemoteGate.manageServers', 'Manage paired servers')}
          </Button>
        )}
        {loaded && pairing && (
          <RuntimeHostAccessForm
            name={name}
            takenNames={servers}
            accessLink={accessLink}
            busy={busy}
            failure={failure}
            onNameChange={setName}
            onAccessLinkChange={setAccessLink}
            onCancel={() => setPairing(false)}
            onSubmit={(allowLoopback) => void pair(allowLoopback)}
          />
        )}
      </div>
    </div>
  )
}
