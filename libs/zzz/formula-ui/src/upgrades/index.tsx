import { registerEnglish } from '@genshin-optimizer/zzz/i18n'
import page_optimize from '../../../localization/assets/locales/en/page_optimize.json'
import upgrades from '../../../localization/assets/locales/en/upgrades.json'

// package.json lists this module, as a build would leave this out otherwise.
registerEnglish({ upgrades, page_optimize })

export { AgentTargetProvider, loadTargetNames } from './AgentTargetProvider'
export {
  type AgentCheck,
  type AgentUpgrades,
  findAgentUpgrades,
  hasGear,
} from './agentChecks'
export { TargetMetric, UpgradeBasis } from './UpgradeBasis'
export { UpgradeMethod } from './UpgradeMethod'
export { UpgradeResults } from './UpgradeResults'
export { UpgradeRow } from './UpgradeRow'
export { useAgentChecks } from './useAgentChecks'
export { type AgentTargetState, useAgentTargets } from './useAgentTargets'
export { useUnchanged } from './useUnchanged'
export { useUpgradeWork } from './useUpgradeWork'
