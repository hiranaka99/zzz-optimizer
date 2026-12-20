import {
  CardThemed,
  ImgIcon,
  NumberInputLazy,
} from '@genshin-optimizer/common/ui'
import type { IConditionalData } from '@genshin-optimizer/game-opt/engine'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalValuesContext,
  FieldDisplayList,
  SetConditionalContext,
  TagFieldDisplay,
} from '@genshin-optimizer/game-opt/sheet-ui'
import {
  commonDefIcon,
  mindscapeDefIcon,
} from '@genshin-optimizer/zzz/assets/common'
import type { CharacterKey, SkillKey } from '@genshin-optimizer/zzz/consts'
import { allSkillKeys } from '@genshin-optimizer/zzz/consts'
import { useCharacterContext } from '@genshin-optimizer/zzz/db-ui'
import * as Sunbringer from '@genshin-optimizer/zzz/formula/meta/char/Sunbringer'
import dm from '@genshin-optimizer/zzz/stats/char/Sunbringer'
import AddIcon from '@mui/icons-material/Add'
import RemoveIcon from '@mui/icons-material/Remove'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import {
  Box,
  Button,
  FormControlLabel,
  IconButton,
  Radio,
  RadioGroup,
  Stack,
  Typography,
} from '@mui/material'
import type { KeyboardEvent, ReactNode } from 'react'
import { useCallback, useContext, useId, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useSetFrameConditionals } from '../hooks/useSetFrameConditionals'
import { skillSectionFlatIconKey } from '../optPanelSections'
import { st, trans } from '../util'
import type { EmbermarkUses } from './sunbringerEmberburst'
import {
  sunbringerEmberburstField,
  sunbringerEmbermarkUses,
  sunbringerM4BonusAbilities,
} from './sunbringerEmberburst'

const key: CharacterKey = 'Sunbringer'
const cond = Sunbringer.conditionals
const [, ch] = trans('char', key)
const ui = (strKey: string, values?: Record<string, string | number>) =>
  ch(`emberburstUi.${strKey}`, values)

/** Every input of the panel, for "Reset" */
const allInputs: IConditionalData[] = [
  ...sunbringerEmbermarkUses.core,
  ...sunbringerEmbermarkUses.m2,
].map(({ metadata }) => metadata)
allInputs.push(cond.maimInstances, cond.teammateMaimDmg, cond.devoteesPhantom)
const allInputNames = new Set(allInputs.map(({ name }) => name))

const m2UsesBySkill = allSkillKeys
  .map((skill) => ({
    skill,
    uses: sunbringerEmbermarkUses.m2.filter((use) => use.skill === skill),
  }))
  .filter(({ uses }) => uses.length)

const toPercent = (decimal: number) => Math.round(decimal * 100)

function skillIcon(skill: SkillKey) {
  return commonDefIcon(
    skillSectionFlatIconKey(skill) as Parameters<typeof commonDefIcon>[0]
  )
}

/** The value of one of the main character's conditionals, and its setter */
function useConditionalValue(
  metadata: IConditionalData
): [value: number, setValue: (value: number) => void] {
  const conditionals = useContext(ConditionalValuesContext)
  const setConditional = useContext(SetConditionalContext)
  const { src } = useContext(TagContext)
  const { sheet, name } = metadata
  const value = useMemo(
    () =>
      conditionals.find(
        (c) =>
          c.sheet === sheet &&
          c.condKey === name &&
          c.src === src &&
          c.dst === null
      )?.condValue ?? 0,
    [conditionals, sheet, name, src]
  )
  const setValue = useCallback(
    (newValue: number) => {
      if (src) setConditional(sheet, name, src, null, newValue)
    },
    [setConditional, sheet, name, src]
  )
  return [value, setValue]
}

/**
 * The inputs of Sunbringer's Emberburst DMG: how often each skill builds up Embermark
 * between two Emberbursts, grouped by where the Embermark comes from
 */
export function SunbringerEmberburstDisplay() {
  const { mindscape } = useCharacterContext()!
  const conditionals = useContext(ConditionalValuesContext)
  const setConditionals = useSetFrameConditionals(key)
  const { src } = useContext(TagContext)

  const filledInputs = useMemo(
    () =>
      conditionals.filter(
        (c) =>
          c.sheet === key &&
          c.src === src &&
          c.condValue &&
          allInputNames.has(c.condKey)
      ),
    [conditionals, src]
  )
  const reset = useCallback(
    () =>
      setConditionals(
        filledInputs.map((input) => ({ ...input, condValue: 0 }))
      ),
    [filledInputs, setConditionals]
  )

  return (
    <Stack spacing={1}>
      <CardThemed>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            columnGap: 3,
            rowGap: 1,
            px: 2,
            py: 1.5,
          }}
        >
          <Typography
            variant="body2"
            sx={{
              flex: '1 1 16rem',
              maxWidth: '72ch',
              color: 'text.secondary',
              textWrap: 'pretty',
            }}
          >
            {ui('desc')}
          </Typography>
          <Button
            size="small"
            color="secondary"
            startIcon={<RestartAltIcon />}
            disabled={!filledInputs.length}
            onClick={reset}
            sx={{ flexShrink: 0, ml: 'auto' }}
          >
            {ui('reset')}
          </Button>
        </Box>
        <FieldDisplayList bgt="normal" sx={{ borderRadius: 0 }}>
          <TagFieldDisplay
            field={sunbringerEmberburstField}
            showZero
            rowSx={{
              px: 2,
              py: 1,
              '& .MuiTypography-root': {
                fontWeight: 700,
                fontVariantNumeric: 'tabular-nums',
              },
            }}
          />
        </FieldDisplayList>
        {mindscape >= 2 && (
          <Box
            component="ul"
            sx={{
              m: 0,
              px: 2,
              py: 1.25,
              listStyle: 'none',
              display: 'flex',
              flexDirection: 'column',
              gap: 0.25,
              color: 'text.secondary',
              typography: 'body2',
            }}
          >
            <li>{ui('m2Note', { pct: toPercent(dm.m2.embermark_bonus_) })}</li>
            {mindscape >= 6 && (
              <li>{ui('m6Note', { pct: toPercent(dm.m6.embermark_) })}</li>
            )}
          </Box>
        )}
      </CardThemed>

      <CardThemed>
        <PanelHeader
          iconSrc={commonDefIcon('coreFlat')}
          title={ui('corePassive')}
        />
        <GroupGrid>
          <InputGroup
            title={ui('skills')}
            detail={ui('share', {
              pct: toPercent(dm.core.embermark_skill_),
            })}
          >
            {sunbringerEmbermarkUses.core.map((uses) => (
              <UsesRow key={uses.metadata.name} uses={uses} />
            ))}
          </InputGroup>
          <InputGroup
            title={ui('maim')}
            detail={ui('share', { pct: toPercent(dm.core.embermark_maim_) })}
          >
            <CountRow
              label={ui('maimInstances')}
              metadata={cond.maimInstances}
            />
            <DmgRow
              label={ui('teammateMaimDmg')}
              metadata={cond.teammateMaimDmg}
            />
          </InputGroup>
          {mindscape >= 4 && (
            <InputGroup
              iconSrc={mindscapeDefIcon(4)}
              title={ui('m4')}
              detail={ui('m4Share', {
                pct: toPercent(dm.m4.embermark_bonus_),
              })}
            >
              <M4BonusPicker />
            </InputGroup>
          )}
        </GroupGrid>
      </CardThemed>

      {mindscape >= 2 ? (
        <CardThemed>
          <PanelHeader
            iconSrc={mindscapeDefIcon(2)}
            title={ui('m2')}
            detail={ui('m2Detail', { pct: toPercent(dm.m2.embermark_) })}
          />
          <GroupColumns>
            {m2UsesBySkill.map(({ skill, uses }) => (
              <InputGroup
                key={skill}
                iconSrc={skillIcon(skill)}
                title={st(`skills.${skill}`)}
              >
                {uses.map((uses) => (
                  <UsesRow key={uses.metadata.name} uses={uses} />
                ))}
              </InputGroup>
            ))}
          </GroupColumns>
        </CardThemed>
      ) : (
        <Typography
          variant="body2"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            px: 2,
            py: 0.5,
            color: 'text.secondary',
          }}
        >
          <ImgIcon src={mindscapeDefIcon(2)} size={1.25} alt="" />
          {ui('m2Locked', { pct: toPercent(dm.m2.embermark_) })}
        </Typography>
      )}
    </Stack>
  )
}

/** Title bar of a card, naming where its Embermark comes from */
function PanelHeader({
  iconSrc,
  title,
  detail,
}: {
  iconSrc: string
  title: ReactNode
  detail?: ReactNode
}) {
  return (
    <Box
      sx={(theme) => ({
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        columnGap: 1,
        px: 2,
        py: 1.25,
        borderBottom: `1px solid ${theme.palette.contentLight.light}`,
      })}
    >
      <ImgIcon src={iconSrc} size={1.5} alt="" />
      <Typography
        variant="h6"
        component="h3"
        sx={{ fontSize: '1.1rem', fontWeight: 700, lineHeight: 1.3 }}
      >
        {title}
      </Typography>
      {detail && (
        <Typography
          variant="body2"
          sx={{ ml: 'auto', color: 'text.secondary' }}
        >
          {detail}
        </Typography>
      )}
    </Box>
  )
}

const groupColumnWidth = '18rem'

/** Lays a few input groups out side by side, sharing the width of the card */
function GroupGrid({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${groupColumnWidth}), 1fr))`,
        alignItems: 'start',
        columnGap: 4,
        rowGap: 3,
        px: 2,
        pt: 2,
        pb: 1.5,
      }}
    >
      {children}
    </Box>
  )
}

/** Packs many input groups of uneven length into balanced columns, read top to bottom */
function GroupColumns({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        columnWidth: groupColumnWidth,
        columnGap: 4,
        px: 2,
        pt: 2,
        '& > section': { breakInside: 'avoid', pb: 3 },
      }}
    >
      {children}
    </Box>
  )
}

/** A titled list of input rows */
function InputGroup({
  iconSrc,
  title,
  detail,
  children,
}: {
  iconSrc?: string
  title: ReactNode
  detail?: ReactNode
  children: ReactNode
}) {
  const titleId = useId()
  return (
    <Box component="section" aria-labelledby={titleId} sx={{ minWidth: 0 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
          minHeight: 28,
          pb: 0.5,
        }}
      >
        <Typography
          id={titleId}
          variant="subtitle2"
          component="h4"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.75,
            fontWeight: 700,
          }}
        >
          {iconSrc && <ImgIcon src={iconSrc} size={1.25} alt="" />}
          {title}
        </Typography>
        {detail && (
          <Typography
            variant="body2"
            sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}
          >
            {detail}
          </Typography>
        )}
      </Box>
      {children}
    </Box>
  )
}

/** A label with its control, which drops below the label when there is no room beside it */
function InputRow({
  labelId,
  label,
  children,
}: {
  labelId: string
  label: ReactNode
  children: ReactNode
}) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        columnGap: 1.5,
        rowGap: 0.5,
        minHeight: 44,
        py: 0.5,
        borderTop: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Typography
        id={labelId}
        variant="body2"
        sx={{ flex: '1 1 8rem', minWidth: 0, textWrap: 'pretty' }}
      >
        {label}
      </Typography>
      <Box sx={{ flexShrink: 0, ml: 'auto' }}>{children}</Box>
    </Box>
  )
}

/** A skill's name, with its kind ("Basic Attack:") toned down so that the name stands out */
function AbilityName({ skill, ability }: { skill: SkillKey; ability: string }) {
  const { t } = useTranslation(`char_${key}_gen`)
  const name = t(`${skill}.${ability}.name`)
  const [, kind, rest] = name.match(/^([^:：]+[:：])\s*(.+)$/) ?? []
  if (!rest) return name
  return (
    <>
      <Box component="span" sx={{ color: 'text.secondary' }}>
        {kind}
      </Box>{' '}
      {rest}
    </>
  )
}

function UsesRow({
  uses: { skill, ability, metadata },
}: {
  uses: EmbermarkUses
}) {
  return (
    <CountRow
      label={<AbilityName skill={skill} ability={ability} />}
      metadata={metadata}
    />
  )
}

/** A whole number entered with a stepper */
function CountRow({
  label,
  metadata,
}: {
  label: ReactNode
  metadata: IConditionalData
}) {
  const { t } = useTranslation(`char_${key}`)
  const labelId = useId()
  const [value, setValue] = useConditionalValue(metadata)
  const filled = value > 0
  const step = (by: number) => setValue(Math.max(0, value + by))
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
    e.preventDefault()
    step(e.key === 'ArrowUp' ? 1 : -1)
  }
  return (
    <InputRow labelId={labelId} label={label}>
      <NumberInputLazy
        value={value}
        onChange={setValue}
        size="small"
        slotProps={{
          htmlInput: { min: 0, 'aria-labelledby': labelId, onKeyDown },
          input: {
            startAdornment: (
              <StepButton
                label={t('emberburstUi.fewer')}
                describedBy={labelId}
                disabled={!filled}
                onClick={() => step(-1)}
              >
                <RemoveIcon fontSize="small" />
              </StepButton>
            ),
            endAdornment: (
              <StepButton
                label={t('emberburstUi.more')}
                describedBy={labelId}
                onClick={() => step(1)}
              >
                <AddIcon fontSize="small" />
              </StepButton>
            ),
          },
        }}
        sx={[
          {
            '& .MuiOutlinedInput-root': { px: 0.25 },
            '& .MuiOutlinedInput-input': {
              width: '2rem',
              px: 0,
              py: 0.75,
              textAlign: 'center',
              fontVariantNumeric: 'tabular-nums',
              color: 'text.secondary',
            },
          },
          // A filled row stands out by weight and brightness as well as by colour
          filled && {
            '& .MuiOutlinedInput-input': {
              color: 'text.primary',
              fontWeight: 700,
            },
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: 'success.main',
            },
          },
        ]}
      />
    </InputRow>
  )
}

/** Stepper buttons stay out of the tab order: the field itself takes typing and the arrow keys */
function StepButton({
  label,
  describedBy,
  disabled,
  onClick,
  children,
}: {
  label: string
  describedBy: string
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <IconButton
      size="small"
      tabIndex={-1}
      aria-label={label}
      aria-describedby={describedBy}
      disabled={disabled}
      onClick={onClick}
      sx={{ p: 0.75 }}
    >
      {children}
    </IconButton>
  )
}

/** A DMG amount typed in directly */
function DmgRow({
  label,
  metadata,
}: {
  label: ReactNode
  metadata: IConditionalData
}) {
  const labelId = useId()
  const [value, setValue] = useConditionalValue(metadata)
  const filled = value > 0
  return (
    <InputRow labelId={labelId} label={label}>
      <NumberInputLazy
        value={value}
        onChange={setValue}
        float
        size="small"
        slotProps={{ htmlInput: { min: 0, 'aria-labelledby': labelId } }}
        sx={[
          {
            '& .MuiOutlinedInput-input': {
              width: '5.5rem',
              px: 1.25,
              py: 0.75,
              textAlign: 'right',
              fontVariantNumeric: 'tabular-nums',
              color: 'text.secondary',
            },
          },
          filled && {
            '& .MuiOutlinedInput-input': {
              color: 'text.primary',
              fontWeight: 700,
            },
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: 'success.main',
            },
          },
        ]}
      />
    </InputRow>
  )
}

/** Which skill gets the one-time Mindscape 4 bonus. Value 0 is "none", and value `i` is `list[i - 1]` */
function M4BonusPicker() {
  const labelId = useId()
  const [value, setValue] = useConditionalValue(cond.devoteesPhantom)
  return (
    <Box
      sx={{
        pt: 1,
        borderTop: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Typography id={labelId} variant="body2" sx={{ color: 'text.secondary' }}>
        {ui('m4Label')}
      </Typography>
      <RadioGroup
        aria-labelledby={labelId}
        value={value}
        onChange={(_, newValue) => setValue(Number(newValue))}
      >
        <M4BonusOption value={0} label={ui('m4None')} />
        {cond.devoteesPhantom.list.map((option, index) => (
          <M4BonusOption
            key={option}
            value={index + 1}
            label={<AbilityName {...sunbringerM4BonusAbilities[option]} />}
          />
        ))}
      </RadioGroup>
    </Box>
  )
}

function M4BonusOption({ value, label }: { value: number; label: ReactNode }) {
  return (
    <FormControlLabel
      value={value}
      control={<Radio size="small" />}
      label={label}
      slotProps={{ typography: { variant: 'body2' } }}
      sx={{
        mr: 0,
        alignItems: 'flex-start',
        '& .MuiTypography-root': { pt: 1 },
      }}
    />
  )
}
