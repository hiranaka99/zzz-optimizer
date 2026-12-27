import { createTestDBStorage } from '@genshin-optimizer/common/database'
import {
  allDiscSetKeys,
  discMaxLevel,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import type { IDisc } from '@genshin-optimizer/zzz/schema'
import {
  discSchema,
  parseStoredDisc,
  validateDisc,
  validateDiscWithErrors,
} from '@genshin-optimizer/zzz/schema'
import { ZzzDatabase } from '../Database'

// A plain version of the rules that the fast readers must match.
function applyDiscRules(disc: IDisc): IDisc | undefined {
  const { slotKey, rarity } = disc
  const mainStats = discSlotToMainStatKeys[slotKey]
  const mainStatKey = mainStats.includes(disc.mainStatKey)
    ? disc.mainStatKey
    : mainStats[0]
  const substats = disc.substats.filter(({ key, upgrades }) => key && upgrades)
  if (substats.some(({ key }) => key === mainStatKey)) return undefined
  const level = disc.level > discMaxLevel[rarity] ? 0 : disc.level
  return { ...disc, level, mainStatKey, substats }
}

function hpDisc(level: number, substats: IDisc['substats']): IDisc {
  return {
    setKey: allDiscSetKeys[0],
    rarity: 'S',
    level,
    slotKey: '1',
    mainStatKey: 'hp',
    substats,
    location: '',
    lock: false,
    trash: false,
  }
}

describe('DiscDataManager', () => {
  let database: ZzzDatabase
  let discs: ZzzDatabase['discs']

  beforeEach(() => {
    const dbStorage = createTestDBStorage('zzz')
    database = new ZzzDatabase(1, dbStorage)
    discs = database.discs
  })

  const disc: IDisc = {
    setKey: 'AstralVoice',
    rarity: 'S',
    level: 3,
    slotKey: '4',
    mainStatKey: 'hp_',
    substats: [
      { key: 'atk_', upgrades: 1 },
      { key: 'def_', upgrades: 1 },
      { key: 'crit_', upgrades: 1 },
      { key: 'crit_dmg_', upgrades: 1 },
    ],
    location: '',
    lock: false,
    trash: false,
  }

  it('identifies canonical disc JSON and flags any change that breaks optimistic comparisons', () => {
    const raw = JSON.stringify(disc)
    expect(parseStoredDisc(raw)).toEqual({ disc, repaired: false })
    const dated = { ...disc, addedDate: 1766620800000 }
    const datedRaw = JSON.stringify(dated)
    expect(parseStoredDisc(datedRaw)).toEqual({ disc: dated, repaired: false })
    for (const changed of [
      datedRaw.replace('800000', '800000.0'),
      datedRaw.replace('{', '{"addedDate":1766620800000,'),
    ])
      expect(parseStoredDisc(changed)).toEqual({ disc: dated, repaired: true })
    for (const changed of [
      JSON.stringify({ ...disc, trash: undefined }),
      JSON.stringify({ ...disc, id: 'legacy' }),
      JSON.stringify(Object.assign({ lock: false }, disc)),
      raw.replace('{"key":"atk_","upgrades":1}', '{"upgrades":1,"key":"atk_"}'),
      raw.replace('"upgrades":1', '"upgrades":1,"extra":false'),
      raw.replace('"level":3', '"level":3.0'),
      raw.replace('"lock":false', '"lock":true,"lock":false'),
      ' ' + raw,
      JSON.stringify({ ...disc, addedDate: null }),
      JSON.stringify({ ...disc, addedDate: 0.5 }),
    ])
      expect(parseStoredDisc(changed)).toEqual({ disc, repaired: true })
  })

  it('matches the ZOOD schema and disc rules for malformed, fractional and out-of-range values', () => {
    const rows: unknown[] = [
      null,
      undefined,
      true,
      'disc',
      3,
      [],
      {},
      disc,
      { ...disc, id: 'ignored', location: 'Nicole', lock: true, trash: true },
      { ...disc, addedDate: 1766620800000 },
      { ...disc, addedDate: 8.64e15 + 1 },
      { ...disc, addedDate: undefined },
      { ...disc, level: 13, rarity: 'A', slotKey: '2' },
      { ...disc, substats: [{ key: 'atk', upgrades: 2 }, null] },
      { ...disc, substats: [{ key: 'atk', upgrades: 2 }, []] },
      { ...disc, substats: [{ key: 'hp_', upgrades: 0 }] },
      { ...disc, substats: [{ key: 'hp_', upgrades: 1 }] },
    ]
    for (const value of [
      -1,
      -0,
      0,
      1.5,
      6,
      6.1,
      15,
      16,
      Number.POSITIVE_INFINITY,
      Number.NaN,
      null,
      '1',
      'constructor',
      false,
      {},
      [],
    ]) {
      rows.push(
        { ...disc, level: value, substats: [{ key: 'atk', upgrades: value }] },
        {
          setKey: value,
          slotKey: value,
          mainStatKey: value,
          rarity: value,
          location: value,
          lock: value,
          trash: value,
          addedDate: value,
          substats: value,
        },
        { ...disc, substats: [{ key: value, upgrades: 2 }, { key: 'pen' }] }
      )
    }
    for (const row of rows) {
      const parsed = discSchema.safeParse(row)
      const raw = JSON.stringify(row)
      if (raw !== undefined) {
        // Storage sees JSON's normalization of -0 and non-finite numbers,
        // and leaves entries with unknown keys or mismatched main stats untouched.
        const stored = discSchema.safeParse(JSON.parse(raw))
        const storedResult = parseStoredDisc(raw)
        if (!storedResult?.unknown)
          expect(storedResult?.disc).toStrictEqual(
            stored.success ? applyDiscRules(stored.data) : undefined
          )
      }
      expect(validateDisc(row)).toStrictEqual(
        parsed.success ? applyDiscRules(parsed.data) : undefined
      )
    }
  })

  it('groups the copies of a disc, but not discs that differ or are upgrades', () => {
    discs.set('first', disc)
    discs.set('other', { ...disc, setKey: 'SwingJazz' })
    discs.set('equipped', { ...disc, location: 'Nicole' })
    discs.set('locked', { ...disc, lock: true })
    discs.set('lower', {
      ...disc,
      level: 2,
      substats: disc.substats.slice(0, 3),
    })
    discs.set('otherCopy', { ...disc, setKey: 'SwingJazz' })
    discs.set('spare', disc)
    discs.set('secondAgent', { ...disc, location: 'Anby' })
    discs.set('differentSlot', { ...disc, slotKey: '6' })
    discs.set('differentMainStat', { ...disc, mainStatKey: 'anomProf' })
    discs.set('differentRarity', { ...disc, rarity: 'A' })
    discs.set('differentOrder', {
      ...disc,
      substats: [...disc.substats].reverse(),
    })

    expect(discs.duplicateCopyIds).toEqual([
      ['first', 'equipped', 'locked', 'spare', 'secondAgent'],
      ['other', 'otherCopy'],
    ])
  })

  it('keeps duplicates and upgrades separate and prefers matching locations', () => {
    const lower = { ...disc, level: 2, substats: disc.substats.slice(0, 3) }
    discs.set('stored', disc)
    discs.set('equipped', { ...disc, location: 'Anby' })
    discs.set('lowerEquipped', { ...lower, location: 'Nicole' })
    discs.set('lowerStored', lower)
    discs.set('noExtraRoll', { ...disc, level: 2 })
    discs.set('otherSlot', { ...lower, slotKey: '6' })
    const { duplicated, upgraded } = discs.findDups(disc)
    expect(duplicated.map((d) => d.id)).toEqual(['stored', 'equipped'])
    expect(upgraded.map((d) => d.id)).toEqual(['lowerStored', 'lowerEquipped'])
  })

  it('keeps duplicate membership stable across flag and owner changes, including linked partial copies', () => {
    discs.set('first', disc)
    discs.set('partial', { ...disc, substats: disc.substats.slice(0, 3) })
    discs.set('last', disc)
    const groups = discs.duplicateCopyIds
    expect(groups).toEqual([['first', 'partial', 'last']])
    discs.set('last', { location: 'Nicole', lock: true })
    discs.set('first', { trash: true })
    expect(discs.duplicateCopyIds).toBe(groups)
    discs.set('last', { substats: [...disc.substats].reverse() })
    expect(discs.duplicateCopyIds).toEqual([])
  })

  it('retains the roll match from a repeated key beyond a partial scanner row', () => {
    discs.set('legacy', {
      ...disc,
      substats: [
        { key: 'crit_', upgrades: 1 },
        { key: 'def_', upgrades: 1 },
        { key: 'crit_', upgrades: 2 },
      ],
    })
    const partial: IDisc = {
      ...disc,
      substats: [{ key: 'crit_', upgrades: 2 }],
    }
    expect(discs.findDups(partial).duplicated).toEqual([discs.get('legacy')])
  })

  it('matches a partially filled editor row before level or substats are entered', () => {
    discs.set('base', { ...disc, level: 0 })
    discs.set('higher', disc)
    const partial: Partial<IDisc> = { ...disc }
    delete partial.level
    delete partial.substats
    expect(discs.findDups(partial as IDisc)).toEqual({
      duplicated: [discs.get('base')],
      upgraded: [],
    })
  })

  it('matches the current editor bucket after edits, removals and inventory replacement', () => {
    const matches = () => discs.findDups(disc).duplicated.map((copy) => copy.id)
    discs.set('first', { ...disc, setKey: 'SwingJazz' })
    discs.set('second', disc)
    expect(matches()).toEqual(['second'])
    discs.set('first', disc)
    expect(matches()).toEqual(['second', 'first'])
    discs.remove('first')
    expect(matches()).toEqual(['second'])
    discs.set('moved', disc)
    expect(matches()).toEqual(['moved', 'second'])
    discs.remove('second')
    discs.set('moved', { location: 'Nicole' })
    expect(discs.findDups(disc).duplicated[0]).toMatchObject({
      id: 'moved',
      location: 'Nicole',
    })
    discs.copyFrom(new ZzzDatabase(1, createTestDBStorage()).discs)
    expect(matches()).toEqual([])
  })

  it('reflects edits and equipment changes when duplicate review reopens', () => {
    const id = discs.new(disc)
    const copy = discs.new(disc)
    expect(discs.duplicateCopyIds).toEqual([[id, copy]])
    discs.set(copy, { lock: true, location: 'Anby' })
    expect(discs.duplicateCopyIds).toEqual([[id, copy]])
    discs.set(copy, { setKey: 'SwingJazz' })
    expect(discs.duplicateCopyIds).toEqual([])
    discs.set(copy, { setKey: 'AstralVoice' })
    discs.remove(id)
    expect(discs.duplicateCopyIds).toEqual([])
    expect(discs.keys).toEqual([copy])
  })

  it('should reject substat with same key as mainstat', () => {
    const invalid = hpDisc(10, [{ key: 'hp', upgrades: 2 }])
    expect(discs.validate(invalid)).toBeUndefined()
  })
})

describe('validateDiscWithErrors (business logic)', () => {
  it('should validate disc with correct substats', () => {
    const valid = hpDisc(12, [
      { key: 'atk_', upgrades: 2 },
      { key: 'def_', upgrades: 2 },
      { key: 'crit_', upgrades: 2 },
      { key: 'crit_dmg_', upgrades: 1 },
    ])
    const result = validateDiscWithErrors(valid)
    expect(result.validatedDisc).toBeDefined()
    expect(result.errors).toHaveLength(0)
  })

  it.each([
    [
      'substat matches mainstat',
      hpDisc(12, [
        { key: 'hp', upgrades: 2 },
        { key: 'def_', upgrades: 2 },
        { key: 'crit_', upgrades: 2 },
      ]),
      'same as mainstat',
    ],
    [
      'too few substats for level',
      hpDisc(12, [{ key: 'atk_', upgrades: 2 }]),
      'should have at least',
    ],
    [
      'upgrades exceed limit',
      hpDisc(0, [
        { key: 'atk_', upgrades: 10 },
        { key: 'def_', upgrades: 10 },
        { key: 'crit_', upgrades: 10 },
      ]),
      'no more than',
    ],
  ] as const)('should return error if %s', (_name, invalid, message) => {
    const { errors } = validateDiscWithErrors(invalid)
    expect(errors.some((e) => e.includes(message))).toBe(true)
  })
})
