import { i18n } from '@genshin-optimizer/zzz/i18n'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { Setup } from '../formulaTestUtils'
import { renderSheet, rows, setupSheets } from './sheetTestUtils'

// Keep saved settings active and show zero rows so neither can mask a missing lock.
const setups = {
  Burnice: { conds: { abloom: 1 } },
  Harumasa: { conds: { focus: 1 } },
  Jane: {},
  Lycaon: { conds: { glacialRush: 1 } },
  Nekomata: { conds: { pawpad_ambush: 1 } },
  Rina: { conds: { minions_onField: 1 } },
  Soldier0Anby: {},
  Soldier11: {},
} satisfies Record<string, Setup>
const agents = Object.keys(setups)
setupSheets(...agents)
beforeAll(() => {
  vi.stubEnv('NODE_ENV', 'development')
})

// The first nonempty potential.desc in each char_*_gen.json is at level 2.
describe.each([0, 1, 2])('Potential Lv. %i', (potential) => {
  it.each(agents)(
    '%s shows the Potential card only after awakening',
    (agent) => {
      const view = renderSheet(agent, { potential, ...setups[agent] })
      const count = potential === 2 ? 1 : 0
      const title = i18n.t('potential.name', { ns: `char_${agent}_gen` })
      expect(view.getByRole('heading', { name: 'Core' })).toBeTruthy()
      expect(
        view.queryAllByRole('heading', { name: 'Potential' })
      ).toHaveLength(count)
      expect(view.queryAllByText(title)).toHaveLength(count)
      if (agent === 'Harumasa' || agent === 'Lycaon' || agent === 'Nekomata') {
        const name = i18n.t('potentialCond', { ns: `char_${agent}` })
        expect(view.queryAllByRole('button', { name })).toHaveLength(count)
      }
      if (agent === 'Harumasa' && count === 0) {
        expect(rows(view, 'Combat ATK%')).toEqual([])
        expect(rows(view, 'Electric Dash Direct DMG RES Ignore')).toEqual([])
      }
    }
  )
})
