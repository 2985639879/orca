import { WORKTREE_REFRESH_CONCURRENCY } from '../../store/slices/worktrees/listing/worktree-slice-constants'
import { createStartupWorktreeBatch } from '../../store/slices/worktrees/listing/worktree-refresh-pool'
import {
  getRepoExecutionHostId,
  parseExecutionHostId
} from '../../../../shared/execution-host/execution-host'
import { collectWorktreeHydrationRepoIdsFromSession } from '../../lib/workspace/persistence/workspace-session-hydration-keys'
import { mapWithConcurrency } from '../../../../shared/concurrency/map-with-concurrency'
import { timeRendererStartupStep } from '../../startup/startup-diagnostics'
import { useAppStore } from '../../store/index'
import { isWindowsRemoteClient } from '@/runtime/windows-remote-client'
import type { StartupActions } from './startup-actions-selector'
import type { WorkspaceSessionHostRead } from '../../lib/workspace/persistence/workspace-session-host-hydration'

export async function refreshStartupHydrationWorktrees(args: {
  sessionRead: WorkspaceSessionHostRead
  gitEnvironmentPromise: Promise<unknown>
  actions: Pick<StartupActions, 'fetchWorktrees'>
}): Promise<WorkspaceSessionHostRead> {
  const hydrationRepoIds = collectWorktreeHydrationRepoIdsFromSession(
    args.sessionRead.session,
    args.sessionRead.runtimeHostIdByWorkspaceSessionKey
  )
  const hydrationRepoIdSet = new Set(hydrationRepoIds)
  const hydrationRepos = useAppStore.getState().repos.filter((repo) => {
    if (!hydrationRepoIdSet.has(repo.id)) {
      return false
    }
    const kind = parseExecutionHostId(getRepoExecutionHostId(repo))?.kind
    // Disconnected SSH restores local metadata; only runtime-owned repos need placeholders.
    return isWindowsRemoteClient() ? kind === 'runtime' : kind !== 'runtime'
  })
  if (hydrationRepos.length === 0) {
    return args.sessionRead
  }
  const waitForStartupBatch = createStartupWorktreeBatch(hydrationRepos.length)
  await args.gitEnvironmentPromise
  await timeRendererStartupStep('fetch-hydration-worktrees', () =>
    mapWithConcurrency(hydrationRepos, WORKTREE_REFRESH_CONCURRENCY, (repo) =>
      args.actions.fetchWorktrees(repo.id, {
        executionHostId: getRepoExecutionHostId(repo),
        waitForStartupBatch
      })
    )
  )
  return args.sessionRead
}
