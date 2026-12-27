import {
  GeneralAutocomplete,
  GeneralAutocompleteMulti,
  type GeneralAutocompleteProps,
  ImgIcon,
} from '@genshin-optimizer/common/ui'
import { discDefIcon } from '@genshin-optimizer/zzz/assets/discs'
import { allDiscSetKeys, type DiscSetKey } from '@genshin-optimizer/zzz/consts'
import { type ReactNode, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { DiscSetTooltip } from '../GameTooltip'

function useDiscSetOptions() {
  const { t } = useTranslation('discNames_gen')
  return useMemo(
    () => allDiscSetKeys.map((key) => ({ key, label: t(key) })),
    [t]
  )
}

function wrapOptionContent(key: DiscSetKey | '', content: ReactNode) {
  if (!key) return content
  return (
    <DiscSetTooltip
      setKey={key}
      placement="right"
      sx={{ display: 'flex', alignItems: 'center', flexGrow: 1 }}
    >
      {content}
    </DiscSetTooltip>
  )
}

type DiscSetAutocompleteProps = Omit<
  GeneralAutocompleteProps<DiscSetKey | ''>,
  'options' | 'valueKey' | 'onChange' | 'toImg' | 'wrapOptionContent'
> & {
  discSetKey: DiscSetKey | ''
  setDiscSetKey: (key: DiscSetKey | '') => void
}

export function DiscSetAutocomplete({
  discSetKey,
  setDiscSetKey,
  label,
  ...props
}: DiscSetAutocompleteProps) {
  const { t } = useTranslation('disc')
  const options = useDiscSetOptions()
  return (
    <GeneralAutocomplete
      options={options}
      valueKey={discSetKey}
      onChange={(key) => setDiscSetKey(key ?? '')}
      toImg={(key) =>
        key ? <ImgIcon src={discDefIcon(key)} size={1.5} /> : undefined
      }
      wrapOptionContent={wrapOptionContent}
      label={label || t('autocompleteLabels.set')}
      {...props}
    />
  )
}

export function DiscSetMultiAutocomplete({
  discSetKeys,
  setDiscSetKeys,
  totals,
}: {
  discSetKeys: DiscSetKey[]
  setDiscSetKeys: (keys: DiscSetKey[]) => void
  totals: Record<DiscSetKey, string>
}) {
  const { t } = useTranslation('disc')
  const options = useDiscSetOptions()
  return (
    <GeneralAutocompleteMulti
      options={options}
      valueKeys={discSetKeys}
      onChange={setDiscSetKeys}
      totals={totals}
      label={t('autocompleteLabels.sets')}
      toImg={(key) => <ImgIcon src={discDefIcon(key)} size={2} />}
      wrapOptionContent={wrapOptionContent}
    />
  )
}
