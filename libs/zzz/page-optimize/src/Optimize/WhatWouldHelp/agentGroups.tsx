import type { Conditional } from '@genshin-optimizer/game-opt/sheet-ui'
import {
  type AgentSetup,
  agentCalculator,
  agentTag,
  loadCalculatorSheets,
  type SquadMember,
} from '@genshin-optimizer/zzz/formula-ui'
import {
  agentChanges,
  setupAfterChange,
  type TrialChange,
  unsetMindscapeEffects,
} from '@genshin-optimizer/zzz/formula-ui/upgrades'
import { WengineName } from '@genshin-optimizer/zzz/ui/wengine'
import { useId, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { type ChangeGroup, changeText } from './ChangeGroups'

/**
 * One more level of each skill, each further Mindscape and one more W-Engine
 * phase. A group without anything left to raise is left out.
 * @param agent The member of the setup's squad who changes
 */
export function agentGroups(
  setup: AgentSetup,
  agent: SquadMember
): ChangeGroup[] {
  const { squad } = setup
  const { skills, mindscapes, phase } = agentChanges(agent)
  const groups: ChangeGroup[] = [
    {
      id: 'skills',
      title: changeText('agent.skills'),
      notes: changeText('agent.skillsNote'),
      rows: skills.map(({ skill, level, change }) => ({
        id: skill,
        label: changeText(`page_characters:${skill}`, { level }),
        change,
      })),
    },
    {
      id: 'mindscapes',
      title: changeText('agent.mindscapes'),
      notes: changeText('agent.mindscapesNote'),
      rows: mindscapes.map(({ mindscape, change }) => {
        const effects = unsetMindscapeEffects(
          agent.character,
          mindscape,
          squad.settings.conditionals
        )
        return {
          id: `${mindscape}`,
          label: changeText('agent.mindscape', { number: mindscape }),
          notes: !!effects.length && (
            <UnsetEffects effects={effects} setup={setup} change={change} />
          ),
          change,
        }
      }),
    },
    {
      id: 'phase',
      title: changeText('agent.phase'),
      notes: agent.wengine && <WengineName wKey={agent.wengine.key} />,
      rows: phase
        ? [
            {
              id: `${phase.phase}`,
              label: changeText('ui:phase', { value: phase.phase }),
              change: phase.change,
            },
          ]
        : [],
    },
  ]
  return groups.filter(({ rows }) => rows.length)
}

type ChangedSetup = { setup: AgentSetup; change: TrialChange }

function UnsetEffects({
  effects,
  ...changed
}: ChangedSetup & { effects: Conditional['label'][] }) {
  const { t } = useTranslation('whatWouldHelp')
  const titleId = useId()
  return (
    <>
      <div id={titleId}>{t('agent.unsetEffects')}</div>
      <ul
        aria-labelledby={titleId}
        style={{ margin: 0, paddingInlineStart: 20 }}
      >
        {effects.map((label, i) => (
          <li key={i}>
            {typeof label === 'function' ? (
              <DynamicLabel label={label} {...changed} />
            ) : (
              label
            )}
          </li>
        ))}
      </ul>
    </>
  )
}

/** A label that can depend on the Mindscape: that of the trial, not the current one */
function DynamicLabel({
  label,
  setup,
  change,
}: ChangedSetup & { label: Extract<Conditional['label'], CallableFunction> }) {
  const trial = useMemo(() => setupAfterChange(setup, change), [setup, change])
  const pending = loadCalculatorSheets(trial)
  if (pending) throw pending
  const calc = useMemo(
    () => agentCalculator(trial).withTag(agentTag(change.member)),
    [trial, change]
  )
  return label(calc, 0)
}
