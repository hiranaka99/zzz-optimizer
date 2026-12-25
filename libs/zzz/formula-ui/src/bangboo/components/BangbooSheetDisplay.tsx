import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  type Conditional,
  ConditionalValuesContext,
  DocumentDisplay,
  SetConditionalContext,
  type SetConditionalFunc,
  SrcDstDisplayContext,
  type UISheetElement,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { TeamBangboo } from '@genshin-optimizer/zzz/db'
import { bangbooReach } from '@genshin-optimizer/zzz/formula'
import {
  CharacterName,
  useCharacterNames,
} from '@genshin-optimizer/zzz/ui/character'
import { Stack, Typography } from '@mui/material'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { agentTag } from '../../agentCalculator'
import { bangbooUiSheets, readTeamSheets } from '../../teamSheets'

type SetBangbooConditional = (
  src: CharacterKey,
  condKey: string,
  condValue: number
) => void

/** What a squad's Bangboo does, with its settings for each of the `members`. */
export function BangbooSheetDisplay({
  bangboo,
  members,
  setConditional,
}: {
  bangboo: TeamBangboo
  members: readonly CharacterKey[]
  setConditional: SetBangbooConditional
}) {
  readTeamSheets([], [], [bangboo.key])
  return Object.entries(bangbooUiSheets[bangboo.key] ?? {}).map(
    ([skillKey, section]) => (
      <BangbooSkill
        key={skillKey}
        section={section}
        bangboo={bangboo}
        members={members}
        setConditional={setConditional}
      />
    )
  )
}

function BangbooSkill({
  section: { title, documents },
  ...settings
}: Parameters<typeof BangbooSheetDisplay>[0] & { section: UISheetElement }) {
  // What has no setting is the same for everyone it reaches, so show it once.
  const { agents } = bangbooReach(settings.bangboo, settings.members)
  const [reached] = agents
  const reachedTag = useMemo(() => reached && agentTag(reached), [reached])
  const { t } = useTranslation('page_optimize')
  const { names } = useCharacterNames()
  return (
    <Stack spacing={1}>
      <Typography variant="subtitle1" component="h4">
        {title}
      </Typography>
      {documents.map((document, i) =>
        document.type === 'fields' ? (
          reachedTag && (
            <TagContext.Provider key={i} value={reachedTag}>
              {agents.length < settings.members.length && (
                <Typography variant="body2">
                  {t('bangboo.onlyFor', {
                    names: agents.map((key) => names[key]),
                  })}
                </Typography>
              )}
              <DocumentDisplay document={document} bgt="light" />
            </TagContext.Provider>
          )
        ) : document.type === 'conditional' ? (
          settings.members.map((member) => (
            <MemberConditional
              key={`${i}:${member}`}
              conditional={document.conditional}
              member={member}
              {...settings}
            />
          ))
        ) : (
          <DocumentDisplay
            key={i}
            document={document}
            typoVariant="body2"
            collapse
            bgt="light"
          />
        )
      )}
    </Stack>
  )
}

/** Every squad member has the settings of the Bangboo's sheet for themselves. */
function MemberConditional({
  conditional,
  member,
  bangboo: { key, conditionals },
  setConditional,
}: {
  conditional: Conditional
  member: CharacterKey
  bangboo: TeamBangboo
  setConditional: SetBangbooConditional
}) {
  const document = useMemo(
    () => ({
      type: 'conditional' as const,
      conditional: {
        ...conditional,
        badge: <CharacterName characterKey={member} />,
      },
    }),
    [conditional, member]
  )
  const tag = useMemo(() => agentTag(member), [member])
  const srcDstDisplay = useMemo(
    () => ({
      srcDisplay: { [member]: <CharacterName characterKey={member} /> },
      dstDisplay: {},
      showSrcPicker: false,
      showDstPicker: false,
    }),
    [member]
  )
  const values = useMemo(
    () =>
      conditionals
        .filter(({ src }) => src === member)
        .map((row) => ({ ...row, sheet: key, dst: null })),
    [conditionals, member, key]
  )
  const set: SetConditionalFunc = (_sheet, condKey, _src, _dst, value) =>
    setConditional(member, condKey, value)
  return (
    <TagContext.Provider value={tag}>
      <SrcDstDisplayContext.Provider value={srcDstDisplay}>
        <ConditionalValuesContext.Provider value={values}>
          <SetConditionalContext.Provider value={set}>
            <DocumentDisplay document={document} bgt="light" />
          </SetConditionalContext.Provider>
        </ConditionalValuesContext.Provider>
      </SrcDstDisplayContext.Provider>
    </TagContext.Provider>
  )
}
