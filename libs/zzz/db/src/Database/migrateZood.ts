import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { ICharacter, IWengine } from '@genshin-optimizer/zzz/schema'
import type {
  ICharMeta,
  IZenlessObjectDescription,
  IZZZDatabase,
} from '../Interfaces'
import {
  currentDBVersion,
  migrateTeamFramesToRef,
  moveSearchedHits,
  moveTeamHits,
  splitRemielleStores,
} from './migrate'

export function migrateZOOD(
  zood: IZenlessObjectDescription & IZZZDatabase
): IZenlessObjectDescription & IZZZDatabase {
  const version = zood.dbVersion ?? 0
  function migrateVersion(version: number, cb: () => void) {
    const dbver = zood.dbVersion ?? 0
    if (dbver < version) {
      cb()
      // Update version upon each successful migration, so we don't
      // need to migrate that part again if later parts fail.
      zood.dbVersion = version
    }
  }

  // Change code name keys to char name keys
  migrateVersion(2, () => {
    function migrateData(oldKey: string, newKey: CharacterKey) {
      const chars = zood['characters'] as ICharacter[]
      if (chars) {
        const char = chars.find((c) => (c?.key as string) === oldKey)
        if (char) {
          char.key = newKey
          ;(char as any).id = newKey
        }
      }

      const charMetas = zood['charMetas'] as ICharMeta[]
      if (charMetas) {
        const charMeta = charMetas.find(
          (c) => ((c as any)['id'] as string) === oldKey
        )
        if (charMeta) {
          ;(charMeta as any)['id'] = newKey
        }
      }

      const discs = zood.discs
      if (
        Array.isArray(discs) &&
        discs.some((disc) => disc?.location === oldKey)
      )
        zood.discs = discs.map((disc) =>
          disc?.location === oldKey ? { ...disc, location: newKey } : disc
        )

      const weng = zood['wengines'] as IWengine[]
      if (weng) {
        weng
          .filter((weng) => (weng?.location as string) === oldKey)
          .forEach((weng) => (weng.location = newKey))
      }
    }
    migrateData('Astra', 'AstraYao')
    migrateData('QingYi', 'Qingyi')
  })

  migrateVersion(3, () => {
    function migrateCharOpt() {
      const charOpts = zood['charOpts'] as any[] | undefined

      if (charOpts) {
        zood['teams'] = charOpts.map((charOpt) => {
          const charKey = charOpt.id as string
          const {
            critMode,
            bonusStats,
            conditionals,
            enemyStats,
            optConfigId,
            teammates: oldTeammates,
            target,
            ...rest
          } = charOpt

          return {
            id: charKey,
            teammates: [
              { characterKey: charKey, optConfigId },
              ...(oldTeammates ?? []).map((ck: any) => ({
                characterKey: ck,
              })),
            ],
            frames: [
              {
                multiplier: 1,
                critMode,
                bonusStats,
                conditionals,
                enemyStats,
                tag: target,
              },
            ],
            ...rest,
          }
        })

        delete zood['charOpts']
      }
    }

    migrateCharOpt()
  })

  migrateVersion(4, () => {
    const teams = zood['teams'] as any[] | undefined
    if (!teams) return
    for (const team of teams) {
      migrateTeamFramesToRef(team)
    }
  })

  migrateVersion(5, () => {
    if (Array.isArray(zood['teams']))
      for (const team of zood['teams']) splitRemielleStores(team)
  })

  migrateVersion(6, () => {
    const { teams, generatedBuildList: lists } = zood
    if (Array.isArray(teams)) for (const team of teams) moveTeamHits(team)
    if (Array.isArray(lists)) for (const list of lists) moveSearchedHits(list)
  })

  zood.dbVersion = currentDBVersion
  if (version > currentDBVersion)
    throw new Error(`Database version ${version} is not supported`)
  return zood
}
