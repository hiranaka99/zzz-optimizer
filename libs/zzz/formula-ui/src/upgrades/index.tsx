import { registerEnglish } from '@genshin-optimizer/zzz/i18n'
import page_optimize from '../../../localization/assets/locales/en/page_optimize.json'
import upgrades from '../../../localization/assets/locales/en/upgrades.json'
import whatWouldHelp from '../../../localization/assets/locales/en/whatWouldHelp.json'

// package.json lists this module, as a build would leave this out otherwise.
registerEnglish({ upgrades, whatWouldHelp, page_optimize })

export { AgentTargetProvider, loadTargetNames } from './AgentTargetProvider'
export { agentChanges } from './agentChanges'
export {
  type AgentCheck,
  type AgentUpgrades,
  findAgentUpgrades,
  hasGear,
} from './agentChecks'
export {
  discChanges,
  type MainStatChanges,
  type StatChange,
} from './discChanges'
export { Gain } from './Gain'
export { unsetMindscapeEffects } from './mindscapeEffects'
export { allEffectsOff, TrialSheetProvider } from './TrialSheetProvider'
export {
  setupAfterChange,
  type TrialChange,
  type TrialResult,
  type TrialWork,
  targetsAfter,
  tryChanges,
} from './trialChanges'
export { TargetMetric, UpgradeBasis } from './UpgradeBasis'
export { UpgradeMethod } from './UpgradeMethod'
export { UpgradeResults } from './UpgradeResults'
export { UpgradeRow } from './UpgradeRow'
export { useAgentChecks } from './useAgentChecks'
export { useAgentSetup } from './useAgentSetup'
export { type AgentTargetState, useAgentTargets } from './useAgentTargets'
export { useUnchanged } from './useUnchanged'
export { useUpgradeWork } from './useUpgradeWork'
export { type WengineChange, wengineChange } from './wengineChange'
