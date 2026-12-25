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
import type { ChangeGroup } from './ChangeGroups'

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
      title: <AgentText id="skills" />,
      notes: <AgentText id="skillsNote" />,
      rows: skills.map(({ skill, level, change }) => ({
        id: skill,
        label: <SkillLevel skill={skill} level={level} />,
        change,
      })),
    },
    {
      id: 'mindscapes',
      title: <AgentText id="mindscapes" />,
      notes: <AgentText id="mindscapesNote" />,
      rows: mindscapes.map(({ mindscape, change }) => {
        const effects = unsetMindscapeEffects(
          agent.character,
          mindscape,
          squad.settings.conditionals
        )
        return {
          id: `${mindscape}`,
          label: <AgentText id="mindscape" number={mindscape} />,
          notes: !!effects.length && (
            <UnsetEffects effects={effects} setup={setup} change={change} />
          ),
          change,
        }
      }),
    },
    {
      id: 'phase',
      title: <AgentText id="phase" />,
      notes: agent.wengine && <WengineName wKey={agent.wengine.key} />,
      rows: phase
        ? [
            {
              id: `${phase.phase}`,
              label: <Phase phase={phase.phase} />,
              change: phase.change,
            },
          ]
        : [],
    },
  ]
  return groups.filter(({ rows }) => rows.length)
}

function AgentText({
  id,
  number,
}: {
  id:
    | 'skills'
    | 'skillsNote'
    | 'mindscapes'
    | 'mindscapesNote'
    | 'mindscape'
    | 'phase'
  number?: number
}) {
  const { t } = useTranslation('whatWouldHelp')
  return t(`agent.${id}`, { number })
}

// As the Agent editor and the W-Engine editor name them

function SkillLevel({ skill, level }: { skill: string; level: number }) {
  const { t } = useTranslation('page_characters')
  return t(skill, { level })
}

function Phase({ phase }: { phase: number }) {
  const { t } = useTranslation('ui')
  return t('phase', { value: phase })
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
