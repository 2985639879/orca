import {
  buildRepoIdToHostSelection,
  buildRepoIdToRepresentative,
  buildSettingsProjectList
} from '../navigation/settings-project-list'
import type { ProjectGroupingSettings } from '../../../../../shared/project/grouping/project-grouping-settings'
import type { ProjectHostSetupProjection } from '../../../../../shared/project/host-setup/project-host-setup-projection'

export function buildSettingsProjectState(args: {
  repos: Parameters<typeof buildSettingsProjectList>[0]
  projectHostSetupProjection: ProjectHostSetupProjection
  groupingSettings?: ProjectGroupingSettings
}) {
  const settingsProjectList = buildSettingsProjectList(args.repos, {
    projects: args.projectHostSetupProjection.projects,
    projectHostSetups: args.projectHostSetupProjection.setups,
    groupingSettings: args.groupingSettings
  })
  return {
    settingsProjectList,
    repoIdToRepresentative: buildRepoIdToRepresentative(settingsProjectList),
    repoIdToHostSelection: buildRepoIdToHostSelection(settingsProjectList)
  }
}
