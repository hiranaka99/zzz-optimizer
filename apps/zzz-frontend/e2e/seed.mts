/**
 * The stored entries of a small database. Leave its version and shape as they
 * are when the database moves on: like a returning player's data, the app's own
 * migrations carry it forward.
 *
 * The keys are from `libs/zzz/consts`, and the discs satisfy
 * `discValidationSchema`. The numbers have no meaning beyond that.
 */
const slots = {
  1: ['hp'],
  2: ['atk'],
  3: ['def'],
  4: ['atk_', 'crit_', 'crit_dmg_'],
  5: ['atk_', 'electric_dmg_'],
  6: ['atk_', 'impact_'],
}

const discs = Object.entries(slots).flatMap(([slotKey, mainStatKeys]) =>
  ['SwingJazz', 'ThunderMetal'].flatMap((setKey) =>
    mainStatKeys.map((mainStatKey) => ({
      setKey,
      rarity: 'S',
      level: 15,
      slotKey,
      mainStatKey,
      // No slot above has one of these as its main stat.
      substats: [
        { key: 'pen', upgrades: 3 },
        { key: 'anomProf', upgrades: 2 },
        { key: 'hp_', upgrades: 2 },
        { key: 'def_', upgrades: 1 },
      ],
      location: '',
      lock: false,
      trash: false,
    }))
  )
)

export const seed: Record<string, unknown> = {
  zzz_db_ver: 6,
  zzz_dbIndex: 1,
  zzz_dbMeta: { name: 'Built site', lastEdit: 0, optCharKey: 'Anby' },
  zzz_character_Anby: {
    key: 'Anby',
    level: 60,
    promotion: 5,
    mindscape: 0,
    core: 6,
    dodge: 1,
    basic: 1,
    chain: 1,
    special: 1,
    assist: 1,
    potential: 0,
  },
  zzz_wengine_0: {
    key: 'HellfireGears',
    level: 60,
    modification: 5,
    phase: 1,
    location: 'Anby',
    lock: false,
  },
  ...Object.fromEntries(discs.map((disc, i) => [`zzz_disc_${i}`, disc])),
  zzz_team_Anby: {
    teammates: [{ characterKey: 'Anby', optConfigId: 'zzz_optConfig_0' }],
    frames: [
      {
        ref: {
          sheet: 'Anby',
          name: 'BasicAttackTurboVolt_0',
          dim: 'standardDmg',
        },
        multiplier: 1,
        critMode: 'avg',
        bonusStats: [],
        conditionals: [],
        enemyStats: [],
      },
    ],
  },
  zzz_optConfig_0: { maxBuildsToShow: 5 },
}
