import { validateDisc } from './disc'
import { parseUploadedDisc } from './rejected'

const disc = {
  setKey: 'SwingJazz',
  rarity: 'S',
  level: 15,
  slotKey: '5',
  mainStatKey: 'pen_',
  substats: [{ key: 'crit_', upgrades: 2 }],
  location: '',
  lock: false,
  trash: false,
}

describe('parseUploadedDisc substats', () => {
  it.each([
    [
      'an unknown string substat key',
      [
        { key: 'crit_', upgrades: 2 },
        { key: 'shear_', upgrades: 1 },
      ],
      [{ field: 'substatKey', value: 'shear_' }],
    ],
    [
      'a main-stat-only key used as a substat',
      [{ key: 'pen_', upgrades: 1 }],
      [{ field: 'substatKey', value: 'pen_' }],
    ],
    [
      'an unknown substat key even with zero upgrades',
      [{ key: 'madeUpStat', upgrades: 0 }],
      [{ field: 'substatKey', value: 'madeUpStat' }],
    ],
    [
      'a non-string substat key',
      [{ key: 123, upgrades: 1 }],
      [{ field: 'substatKey', value: '123' }],
    ],
    [
      'an object substat key',
      [{ key: { stat: 'x' }, upgrades: 1 }],
      [{ field: 'substatKey', value: '{"stat":"x"}' }],
    ],
    ['a missing substat key', [{ upgrades: 1 }], [{ field: 'substatKey' }]],
    [
      'a null substat key',
      [{ key: null, upgrades: 1 }],
      [{ field: 'substatKey' }],
    ],
    [
      'a whitespace-only substat key',
      [{ key: '   ', upgrades: 1 }],
      [{ field: 'substatKey' }],
    ],
    [
      'multiple distinct unknown substats on one disc',
      [
        { key: 'shear_', upgrades: 1 },
        { key: 'madeUpStat', upgrades: 2 },
      ],
      [
        { field: 'substatKey', value: 'shear_' },
        { field: 'substatKey', value: 'madeUpStat' },
      ],
    ],
    [
      'duplicate unknown substats on one disc (deduplicated)',
      [
        { key: 'shear_', upgrades: 1 },
        { key: 'shear_', upgrades: 2 },
      ],
      [{ field: 'substatKey', value: 'shear_' }],
    ],
    ['non-array substats (string)', 'not-an-array', [{ field: 'substats' }]],
    ['non-array substats (null)', null, [{ field: 'substats' }]],
    ['non-array substats (object)', { key: 'crit_' }, [{ field: 'substats' }]],
    ['null substat entry', [null], [{ field: 'substats' }]],
    ['string substat entry', ['bad'], [{ field: 'substats' }]],
    ['array substat entry', [[]], [{ field: 'substats' }]],
    [
      'a malformed substat entry alongside valid ones',
      [{ key: 'crit_', upgrades: 2 }, null],
      [{ field: 'substats' }],
    ],
    [
      'multiple malformed substat entries (reported once)',
      [null, 'bad'],
      [{ field: 'substats' }],
    ],
    [
      'both an unknown substat and a malformed entry',
      [{ key: 'shear_', upgrades: 1 }, null],
      [{ field: 'substatKey', value: 'shear_' }, { field: 'substats' }],
    ],
  ])('rejects a disc with %s', (_, substats, reasons) => {
    const parsed = parseUploadedDisc({ ...disc, substats }, validateDisc)
    expect(parsed).toEqual({ reasons })
  })

  it('accepts omitted substats, empty arrays and empty placeholder substat slots', () => {
    const { substats: _, ...withoutSubstats } = disc
    expect(parseUploadedDisc(withoutSubstats, validateDisc)).toMatchObject({
      disc: { substats: [] },
    })
    expect(
      parseUploadedDisc({ ...disc, substats: [] }, validateDisc)
    ).toMatchObject({
      disc: { substats: [] },
    })
    expect(
      parseUploadedDisc(
        {
          ...disc,
          substats: [
            { key: 'crit_', upgrades: 2 },
            { key: '', upgrades: 0 },
            { key: '', upgrades: 1 },
          ],
        },
        validateDisc
      )
    ).toMatchObject({
      disc: { substats: [{ key: 'crit_', upgrades: 2 }] },
    })
  })

  it('still rejects a known substat matching the main stat as mainStatSubstat', () => {
    expect(
      parseUploadedDisc(
        {
          ...disc,
          mainStatKey: 'hp_',
          substats: [{ key: 'hp_', upgrades: 1 }],
        },
        validateDisc
      )
    ).toEqual({ reasons: [{ field: 'mainStatSubstat', value: 'hp_' }] })
  })
})
