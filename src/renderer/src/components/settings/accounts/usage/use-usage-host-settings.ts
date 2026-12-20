import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { useTranslate } from '@/i18n/use-translate'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import type { GlobalSettings } from '../../../../../../shared/settings/global-settings-types'
import type { RuntimeClientTarget } from '../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'

/** The usage settings the host's own poller reads beside its saved MiniMax/GLM keys. */
export type UsageHostSettings = Partial<
  Pick<
    GlobalSettings,
    'minimaxEndpoint' | 'minimaxGroupId' | 'minimaxUsageModels' | 'zcodePlanSite'
  >
>

export type UsageHostSettingsModel = {
  /** Null while a remote host's values are unknown (loading or unreachable). */
  settings: UsageHostSettings | null
  update: (updates: UsageHostSettings) => Promise<void>
}

function pickLocalUsageHostSettings(settings: GlobalSettings): UsageHostSettings {
  return {
    minimaxEndpoint: settings.minimaxEndpoint,
    minimaxGroupId: settings.minimaxGroupId,
    minimaxUsageModels: settings.minimaxUsageModels,
    zcodePlanSite: settings.zcodePlanSite
  }
}

/** Only a field the host actually reported can be written: settings.update is strict. */
function pickRemoteUsageHostSettings(settings: Partial<GlobalSettings>): UsageHostSettings {
  const picked: UsageHostSettings = {}
  if (settings.minimaxEndpoint === 'overseas' || settings.minimaxEndpoint === 'cn') {
    picked.minimaxEndpoint = settings.minimaxEndpoint
  }
  if (typeof settings.minimaxGroupId === 'string') {
    picked.minimaxGroupId = settings.minimaxGroupId
  }
  if (typeof settings.minimaxUsageModels === 'string') {
    picked.minimaxUsageModels = settings.minimaxUsageModels
  }
  if (settings.zcodePlanSite === 'zai' || settings.zcodePlanSite === 'bigmodel') {
    picked.zcodePlanSite = settings.zcodePlanSite
  }
  return picked
}

export function useUsageHostSettings(
  owner: RuntimeClientTarget,
  hostLabel: string | null,
  hostNamed: boolean,
  localSettings: GlobalSettings,
  updateLocalSettings: (updates: Partial<GlobalSettings>) => Promise<void> | void
): UsageHostSettingsModel {
  const t = useTranslate()
  const ownerEnvironmentId = owner.kind === 'environment' ? owner.environmentId : null
  const [remote, setRemote] = useState<{
    environmentId: string
    settings: UsageHostSettings
  } | null>(null)

  useEffect(() => {
    if (!ownerEnvironmentId) {
      return
    }
    let current = true
    void callRuntimeRpc<{ settings: Partial<GlobalSettings> }>(
      { kind: 'environment', environmentId: ownerEnvironmentId },
      'settings.get',
      undefined,
      { timeoutMs: 15_000 }
    ).then(
      (result) => {
        if (current) {
          setRemote({
            environmentId: ownerEnvironmentId,
            settings: pickRemoteUsageHostSettings(result.settings)
          })
        }
      },
      (error: unknown) => console.error('Failed to load host usage settings:', error)
    )
    return () => {
      current = false
    }
  }, [ownerEnvironmentId])

  if (!ownerEnvironmentId) {
    return {
      settings: pickLocalUsageHostSettings(localSettings),
      update: async (updates) => {
        await updateLocalSettings(updates)
      }
    }
  }
  const remoteSettings = remote?.environmentId === ownerEnvironmentId ? remote.settings : null
  return {
    settings: remoteSettings,
    update: async (updates) => {
      const supportedUpdates: UsageHostSettings = {}
      if (remoteSettings?.minimaxEndpoint !== undefined && updates.minimaxEndpoint !== undefined) {
        supportedUpdates.minimaxEndpoint = updates.minimaxEndpoint
      }
      if (remoteSettings?.minimaxGroupId !== undefined && updates.minimaxGroupId !== undefined) {
        supportedUpdates.minimaxGroupId = updates.minimaxGroupId
      }
      if (
        remoteSettings?.minimaxUsageModels !== undefined &&
        updates.minimaxUsageModels !== undefined
      ) {
        supportedUpdates.minimaxUsageModels = updates.minimaxUsageModels
      }
      if (remoteSettings?.zcodePlanSite !== undefined && updates.zcodePlanSite !== undefined) {
        supportedUpdates.zcodePlanSite = updates.zcodePlanSite
      }
      if (Object.keys(supportedUpdates).length === 0) {
        return
      }
      try {
        const result = await callRuntimeRpc<{ settings: Partial<GlobalSettings> }>(
          { kind: 'environment', environmentId: ownerEnvironmentId },
          'settings.update',
          supportedUpdates,
          { timeoutMs: 15_000 }
        )
        setRemote({
          environmentId: ownerEnvironmentId,
          settings: pickRemoteUsageHostSettings(result.settings)
        })
      } catch (error) {
        toast.error(
          hostNamed
            ? t(
                'auto.components.settings.useUsageHostSettings.updateFailed',
                'Could not update the setting on {{host}}.',
                { host: hostLabel ?? '' }
              )
            : t(
                'auto.components.settings.useUsageHostSettings.updateFailedNoName',
                'Could not update the setting on the remote server.'
              ),
          { description: error instanceof Error ? error.message : String(error) }
        )
      }
    }
  }
}
