// WARNING: Generated file, do not modify
import { expandCatalog } from '../compactCatalog'
import { targetIndex } from './targetIndex'

export const formulaCatalog = expandCatalog({
  ...{
    dimensions: [
      ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      ['standardDmg'],
      ['anomBuildup'],
      ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
    ],
    tags: [
      { attribute: 'physical', damageType1: 'basic', skillType1: 'basicSkill' },
      { damageType1: 'basic', attribute: 'physical', skillType1: 'basicSkill' },
      { attribute: 'physical', damageType1: 'dash', skillType1: 'dodgeSkill' },
      {
        attribute: 'physical',
        damageType1: 'dodgeCounter',
        skillType1: 'dodgeSkill',
      },
      {
        attribute: 'physical',
        damageType1: 'special',
        skillType1: 'specialSkill',
      },
      {
        attribute: 'physical',
        damageType1: 'exSpecial',
        skillType1: 'specialSkill',
      },
      { attribute: 'physical', damageType1: 'chain', skillType1: 'chainSkill' },
      { attribute: 'physical', damageType1: 'ult', skillType1: 'chainSkill' },
      {
        attribute: 'physical',
        damageType1: 'quickAssist',
        skillType1: 'assistSkill',
      },
      {
        attribute: 'physical',
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      {
        attribute: 'physical',
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      { attribute: 'electric', damageType1: 'basic', skillType1: 'basicSkill' },
      { damageType1: 'dash', attribute: 'physical', skillType1: 'dodgeSkill' },
      {
        attribute: 'electric',
        damageType1: 'dodgeCounter',
        skillType1: 'dodgeSkill',
      },
      {
        attribute: 'electric',
        damageType1: 'special',
        skillType1: 'specialSkill',
      },
      {
        attribute: 'electric',
        damageType1: 'exSpecial',
        skillType1: 'specialSkill',
      },
      { attribute: 'electric', damageType1: 'chain', skillType1: 'chainSkill' },
      { attribute: 'electric', damageType1: 'ult', skillType1: 'chainSkill' },
      {
        attribute: 'electric',
        damageType1: 'quickAssist',
        skillType1: 'assistSkill',
      },
      {
        attribute: 'electric',
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      {
        attribute: 'electric',
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      {
        damageType1: 'dodgeCounter',
        attribute: 'physical',
        skillType1: 'dodgeSkill',
      },
      {
        damageType1: 'quickAssist',
        attribute: 'physical',
        skillType1: 'assistSkill',
      },
      { attribute: 'ether', damageType1: 'basic', skillType1: 'basicSkill' },
      { attribute: 'ether', damageType1: 'dash', skillType1: 'dodgeSkill' },
      {
        attribute: 'ether',
        damageType1: 'dodgeCounter',
        skillType1: 'dodgeSkill',
      },
      {
        attribute: 'ether',
        damageType1: 'special',
        skillType1: 'specialSkill',
      },
      {
        attribute: 'ether',
        damageType1: 'exSpecial',
        skillType1: 'specialSkill',
      },
      { attribute: 'ether', damageType1: 'chain', skillType1: 'chainSkill' },
      { attribute: 'ether', damageType1: 'ult', skillType1: 'chainSkill' },
      {
        attribute: 'ether',
        damageType1: 'quickAssist',
        skillType1: 'assistSkill',
      },
      {
        attribute: 'ether',
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      {
        attribute: 'ether',
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      { attribute: 'fire', damageType1: 'basic', skillType1: 'basicSkill' },
      {
        attribute: 'fire',
        damageType1: 'dodgeCounter',
        skillType1: 'dodgeSkill',
      },
      { attribute: 'fire', damageType1: 'dash', skillType1: 'dodgeSkill' },
      {
        attribute: 'fire',
        damageType1: 'exSpecial',
        skillType1: 'specialSkill',
      },
      { attribute: 'fire', damageType1: 'chain', skillType1: 'chainSkill' },
      { attribute: 'fire', damageType1: 'ult', skillType1: 'chainSkill' },
      {
        attribute: 'fire',
        damageType1: 'quickAssist',
        skillType1: 'assistSkill',
      },
      {
        attribute: 'fire',
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      {
        attribute: 'fire',
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      {
        damageType1: 'special',
        attribute: 'physical',
        skillType1: 'specialSkill',
      },
      { attribute: 'fire', damageType1: 'special', skillType1: 'specialSkill' },
      { attribute: 'fire', skillType1: 'assistSkill' },
      {
        damageType1: 'exSpecial',
        attribute: 'physical',
        skillType1: 'specialSkill',
      },
      {
        damageType1: 'assistFollowUp',
        attribute: 'physical',
        skillType1: 'assistSkill',
      },
      {
        attribute: 'physical',
        damageType1: 'counterAssist',
        skillType1: 'assistSkill',
      },
      { attribute: 'electric', damageType1: 'dash', skillType1: 'dodgeSkill' },
      {
        attribute: 'electric',
        damageType1: 'maim',
        skillType1: 'specialSkill',
      },
      {
        attribute: 'electric',
        damageType1: 'counterAssist',
        skillType1: 'assistSkill',
      },
      { damageType1: 'chain', attribute: 'physical', skillType1: 'chainSkill' },
      { damageType1: 'ult', attribute: 'physical', skillType1: 'chainSkill' },
      { attribute: 'ice', damageType1: 'basic', skillType1: 'basicSkill' },
      { attribute: 'ice', damageType1: 'dash', skillType1: 'dodgeSkill' },
      {
        attribute: 'ice',
        damageType1: 'dodgeCounter',
        skillType1: 'dodgeSkill',
      },
      { attribute: 'ice', damageType1: 'special', skillType1: 'specialSkill' },
      {
        attribute: 'ice',
        damageType1: 'exSpecial',
        skillType1: 'specialSkill',
      },
      { attribute: 'ice', damageType1: 'chain', skillType1: 'chainSkill' },
      { attribute: 'ice', damageType1: 'ult', skillType1: 'chainSkill' },
      {
        attribute: 'ice',
        damageType1: 'quickAssist',
        skillType1: 'assistSkill',
      },
      {
        attribute: 'ice',
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      {
        attribute: 'ice',
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      { attribute: 'ice', damageType1: 'basic', skillType1: 'dodgeSkill' },
      { attribute: 'ice', damageType1: 'basic', skillType1: 'assistSkill' },
      {
        attribute: 'physical',
        damageType1: 'exSpecial',
        damageType2: 'dash',
        skillType1: 'specialSkill',
      },
      {
        attribute: 'fire',
        damageType1: 'chain',
        damageType2: 'aftershock',
        skillType1: 'chainSkill',
      },
      { damageType1: 'basic', skillType1: 'basicSkill', attribute: 'physical' },
      { damageType1: 'dash', skillType1: 'dodgeSkill', attribute: 'physical' },
      {
        attribute: 'ether',
        damageType1: 'basic',
        damageType2: 'aftershock',
        skillType1: 'basicSkill',
      },
      {
        attribute: 'ether',
        damageType1: 'special',
        damageType2: 'aftershock',
        skillType1: 'specialSkill',
      },
      {
        attribute: 'ether',
        damageType1: 'quickAssist',
        damageType2: 'aftershock',
        skillType1: 'assistSkill',
      },
      {
        attribute: 'fire',
        damageType1: 'basic',
        damageType2: 'aftershock',
        skillType1: 'basicSkill',
      },
      {
        attribute: 'fire',
        damageType1: 'special',
        damageType2: 'aftershock',
        skillType1: 'specialSkill',
      },
      {
        attribute: 'fire',
        damageType1: 'exSpecial',
        damageType2: 'aftershock',
        skillType1: 'specialSkill',
      },
      {
        attribute: 'fire',
        damageType1: 'ult',
        damageType2: 'aftershock',
        skillType1: 'chainSkill',
      },
      {
        damageType1: 'special',
        damageType2: 'aftershock',
        attribute: 'physical',
        skillType1: 'specialSkill',
      },
      {
        attribute: 'ether',
        damageType1: 'exSpecial',
        damageType2: 'aftershock',
        skillType1: 'specialSkill',
      },
      {
        attribute: 'ether',
        damageType1: 'entrySkill',
        skillType1: 'assistSkill',
      },
      {
        attribute: 'ether',
        damageType1: 'counterAssist',
        skillType1: 'assistSkill',
      },
      {
        attribute: 'ether',
        damageType1: 'assistFollowUp',
        damageType2: 'aftershock',
        skillType1: 'assistSkill',
      },
      { attribute: 'wind', damageType1: 'basic', skillType1: 'basicSkill' },
      { attribute: 'wind', damageType1: 'dash', skillType1: 'dodgeSkill' },
      {
        attribute: 'wind',
        damageType1: 'dodgeCounter',
        skillType1: 'dodgeSkill',
      },
      { attribute: 'wind', damageType1: 'special', skillType1: 'specialSkill' },
      {
        attribute: 'wind',
        damageType1: 'exSpecial',
        skillType1: 'specialSkill',
      },
      { attribute: 'wind', damageType1: 'chain', skillType1: 'chainSkill' },
      { attribute: 'wind', damageType1: 'ult', skillType1: 'chainSkill' },
      { attribute: 'wind', damageType1: 'basic', skillType1: 'assistSkill' },
      {
        attribute: 'wind',
        damageType1: 'quickAssist',
        skillType1: 'assistSkill',
      },
      {
        attribute: 'wind',
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      {
        attribute: 'wind',
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      {
        attribute: 'wind',
        damageType1: 'entrySkill',
        skillType1: 'assistSkill',
      },
      {
        attribute: 'electric',
        damageType1: 'special',
        damageType2: 'aftershock',
        skillType1: 'specialSkill',
      },
      {
        attribute: 'electric',
        damageType1: 'chain',
        damageType2: 'aftershock',
        skillType1: 'chainSkill',
      },
      {
        attribute: 'electric',
        damageType1: 'ult',
        damageType2: 'aftershock',
        skillType1: 'chainSkill',
      },
      { attribute: 'fire', damageType1: 'maim', skillType1: 'basicSkill' },
      {
        attribute: 'fire',
        damageType1: 'counterAssist',
        skillType1: 'assistSkill',
      },
      {
        attribute: 'electric',
        damageType1: 'basic',
        damageType2: 'aftershock',
        skillType1: 'basicSkill',
      },
      {
        attribute: 'physical',
        damageType1: 'entrySkill',
        skillType1: 'assistSkill',
      },
      {
        damageType1: 'basic',
        damageType2: 'aftershock',
        attribute: 'physical',
        skillType1: 'basicSkill',
      },
      {
        attribute: 'ice',
        damageType1: 'entrySkill',
        skillType1: 'assistSkill',
      },
    ],
    templates: [
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'physical',
          },
        },
        overlays: { damageType1: true, damageType2: true },
      },
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'physical',
          },
        },
      },
      {
        dims: {
          anomalyDmg: {
            et: 'own',
            qt: 'formula',
            q: 'anomalyDmg',
            attribute: 'physical',
            damageType1: 'anomaly',
          },
        },
      },
      {
        dims: {
          anomalyDmg: {
            et: 'own',
            qt: 'formula',
            q: 'anomalyDmg',
            attribute: 'physical',
            damageType1: 'disorder',
          },
        },
      },
      {
        dims: {
          anomalyDmg: {
            et: 'own',
            qt: 'formula',
            q: 'anomalyDmg',
            attribute: 'physical',
            damageType1: 'vortex',
          },
        },
      },
      {
        dims: {
          anomBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'anomBuildup',
            attribute: 'physical',
          },
        },
      },
      {
        dims: {
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            attribute: 'physical',
          },
        },
      },
      [0, 0, 'basic'],
      [0, 1, 'basic'],
      [0, 2, 'dodge'],
      [0, 3, 'dodge'],
      [0, 4, 'special'],
      [0, 5, 'special'],
      [0, 6, 'chain'],
      [0, 7, 'chain'],
      [0, 8, 'assist'],
      [0, 9, 'assist'],
      [0, 10, 'assist'],
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'physical',
            damageType1: 'elemental',
          },
        },
      },
      { dims: { final: { et: 'own', qt: 'final', q: 'hp', sheet: 'agg' } } },
      { dims: { final: { et: 'own', qt: 'final', q: 'atk', sheet: 'agg' } } },
      { dims: { final: { et: 'own', qt: 'final', q: 'def', sheet: 'agg' } } },
      {
        dims: { final: { et: 'own', qt: 'final', q: 'impact', sheet: 'agg' } },
      },
      {
        dims: {
          final: { et: 'own', qt: 'final', q: 'sheerForce', sheet: 'agg' },
        },
      },
      { dims: { final: { et: 'own', qt: 'final', q: 'crit_', sheet: 'agg' } } },
      {
        dims: {
          final: { et: 'own', qt: 'final', q: 'crit_dmg_', sheet: 'agg' },
        },
      },
      {
        dims: {
          final: { et: 'own', qt: 'final', q: 'laceration_dmg_', sheet: 'agg' },
        },
      },
      { dims: { final: { et: 'own', qt: 'final', q: 'pen_', sheet: 'agg' } } },
      { dims: { final: { et: 'own', qt: 'final', q: 'pen', sheet: 'agg' } } },
      {
        dims: {
          final: { et: 'own', qt: 'final', q: 'enerRegen', sheet: 'agg' },
        },
      },
      {
        dims: {
          final: { et: 'own', qt: 'final', q: 'anomProf', sheet: 'agg' },
        },
      },
      {
        dims: { final: { et: 'own', qt: 'final', q: 'anomMas', sheet: 'agg' } },
      },
      {
        dims: { final: { et: 'own', qt: 'final', q: 'dmg_', sheet: 'agg' } },
        overlays: { attribute: true },
      },
      {
        dims: {
          final: { et: 'own', qt: 'final', q: 'gashBuildup_', sheet: 'agg' },
        },
      },
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'electric',
          },
        },
        overlays: { damageType1: true, damageType2: true },
      },
      {
        dims: {
          anomalyDmg: {
            et: 'own',
            qt: 'formula',
            q: 'anomalyDmg',
            attribute: 'electric',
            damageType1: 'anomaly',
          },
        },
      },
      {
        dims: {
          anomalyDmg: {
            et: 'own',
            qt: 'formula',
            q: 'anomalyDmg',
            attribute: 'electric',
            damageType1: 'disorder',
          },
        },
      },
      {
        dims: {
          anomalyDmg: {
            et: 'own',
            qt: 'formula',
            q: 'anomalyDmg',
            attribute: 'electric',
            damageType1: 'vortex',
          },
        },
      },
      {
        dims: {
          anomBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'anomBuildup',
            attribute: 'electric',
          },
        },
      },
      {
        dims: {
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            attribute: 'electric',
          },
        },
      },
      [0, 11, 'basic'],
      [0, 12, 'dodge'],
      [0, 13, 'dodge'],
      [0, 14, 'special'],
      [0, 15, 'special'],
      [0, 16, 'chain'],
      [0, 17, 'chain'],
      [0, 18, 'assist'],
      [0, 19, 'assist'],
      [0, 20, 'assist'],
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'electric',
          },
        },
      },
      [0, 21, 'dodge'],
      [0, 22, 'assist'],
      {
        dims: {
          derivedDmg: {
            et: 'own',
            qt: 'formula',
            q: 'derivedDmg',
            attribute: 'electric',
            damageType1: 'anomaly',
          },
        },
      },
      { dims: { shield: { et: 'own', qt: 'formula', q: 'shield' } } },
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'ether',
          },
        },
        overlays: { damageType1: true, damageType2: true },
      },
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'ether',
          },
        },
      },
      {
        dims: {
          anomalyDmg: {
            et: 'own',
            qt: 'formula',
            q: 'anomalyDmg',
            attribute: 'ether',
            damageType1: 'anomaly',
          },
        },
      },
      {
        dims: {
          anomalyDmg: {
            et: 'own',
            qt: 'formula',
            q: 'anomalyDmg',
            attribute: 'ether',
            damageType1: 'disorder',
          },
        },
      },
      {
        dims: {
          anomalyDmg: {
            et: 'own',
            qt: 'formula',
            q: 'anomalyDmg',
            attribute: 'ether',
            damageType1: 'vortex',
          },
        },
      },
      {
        dims: {
          anomBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'anomBuildup',
            attribute: 'ether',
          },
        },
      },
      {
        dims: {
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            attribute: 'ether',
          },
        },
      },
      [0, 23, 'basic'],
      [0, 24, 'dodge'],
      [0, 25, 'dodge'],
      [0, 26, 'special'],
      [0, 27, 'special'],
      [0, 28, 'chain'],
      [0, 29, 'chain'],
      [0, 30, 'assist'],
      [0, 31, 'assist'],
      [0, 32, 'assist'],
      {
        dims: {
          derivedDmg: {
            et: 'own',
            qt: 'formula',
            q: 'derivedDmg',
            attribute: 'ether',
            damageType1: 'anomaly',
            damageType2: 'abloom',
          },
        },
      },
      { dims: { heal: { et: 'own', qt: 'formula', q: 'heal' } } },
      {
        dims: {
          sheerDmg: {
            et: 'own',
            qt: 'formula',
            q: 'sheerDmg',
            attribute: 'fire',
            damageType1: 'sheer',
          },
        },
        overlays: { damageType1: true, damageType2: true },
      },
      {
        dims: {
          anomalyDmg: {
            et: 'own',
            qt: 'formula',
            q: 'anomalyDmg',
            attribute: 'fire',
            damageType1: 'anomaly',
          },
        },
      },
      {
        dims: {
          anomalyDmg: {
            et: 'own',
            qt: 'formula',
            q: 'anomalyDmg',
            attribute: 'fire',
            damageType1: 'disorder',
          },
        },
      },
      {
        dims: {
          anomalyDmg: {
            et: 'own',
            qt: 'formula',
            q: 'anomalyDmg',
            attribute: 'fire',
            damageType1: 'vortex',
          },
        },
      },
      {
        dims: {
          anomBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'anomBuildup',
            attribute: 'fire',
          },
        },
      },
      {
        dims: {
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            attribute: 'fire',
          },
        },
      },
      [1, 33, 'basic'],
      [1, 34, 'dodge'],
      [1, 35, 'dodge'],
      [1, 36, 'special'],
      [1, 37, 'chain'],
      [1, 38, 'chain'],
      [1, 39, 'assist'],
      [1, 40, 'assist'],
      [1, 41, 'assist'],
      {
        dims: {
          sheerDmg: {
            et: 'own',
            qt: 'formula',
            q: 'sheerDmg',
            attribute: 'fire',
            damageType1: 'elemental',
          },
        },
      },
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'fire',
          },
        },
        overlays: { damageType1: true, damageType2: true },
      },
      [0, 34, 'dodge'],
      [0, 42, 'special'],
      [0, 36, 'special'],
      [0, 37, 'chain'],
      [0, 38, 'chain'],
      [0, 39, 'assist'],
      [0, 40, 'assist'],
      [0, 41, 'assist'],
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'fire',
          },
        },
      },
      [0, 33, 'basic'],
      {
        dims: {
          standardDmg: {
            et: 'display',
            qt: 'formula',
            q: 'standardDmg',
            skillType1: 'basicSkill',
            attribute: 'fire',
            damageType1: 'basic',
          },
          dazeBuildup: {
            et: 'display',
            qt: 'formula',
            q: 'dazeBuildup',
            skillType1: 'basicSkill',
            attribute: 'fire',
            damageType1: 'basic',
          },
          anomBuildup: {
            et: 'display',
            qt: 'formula',
            q: 'anomBuildup',
            skillType1: 'basicSkill',
            attribute: 'fire',
            damageType1: 'basic',
          },
        },
        skill: 'basic',
      },
      [0, 35, 'dodge'],
      [0, 43, 'special'],
      [2, 44, 'assist'],
      [3, 44, 'assist'],
      {
        dims: {
          anomalyDmg: {
            et: 'display',
            qt: 'formula',
            q: 'anomalyDmg',
            damageType1: 'anomaly',
            damageType2: 'abloom',
          },
        },
      },
      [0, 45, 'special'],
      [0, 46, 'assist'],
      [0, 47, 'assist'],
      [0, 48, 'dodge'],
      {
        dims: {
          sharpDmg: {
            et: 'own',
            qt: 'formula',
            q: 'sharpDmg',
            attribute: 'electric',
          },
        },
        overlays: { damageType1: true, damageType2: true },
      },
      [4, 11, 'basic'],
      [4, 48, 'dodge'],
      [4, 13, 'dodge'],
      [4, 14, 'special'],
      [4, 15, 'special'],
      [4, 49, 'special'],
      [4, 16, 'chain'],
      [4, 17, 'chain'],
      [4, 18, 'assist'],
      [4, 19, 'assist'],
      [4, 20, 'assist'],
      [4, 50, 'assist'],
      [0, 51, 'chain'],
      [0, 52, 'chain'],
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'physical',
            damageType1: 'exSpecial',
          },
        },
      },
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'ice',
          },
        },
        overlays: { damageType1: true, damageType2: true },
      },
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'ice',
          },
        },
      },
      {
        dims: {
          anomalyDmg: {
            et: 'own',
            qt: 'formula',
            q: 'anomalyDmg',
            attribute: 'ice',
            damageType1: 'anomaly',
          },
        },
      },
      {
        dims: {
          anomalyDmg: {
            et: 'own',
            qt: 'formula',
            q: 'anomalyDmg',
            attribute: 'ice',
            damageType1: 'disorder',
          },
        },
      },
      {
        dims: {
          anomalyDmg: {
            et: 'own',
            qt: 'formula',
            q: 'anomalyDmg',
            attribute: 'ice',
            damageType1: 'vortex',
          },
        },
      },
      {
        dims: {
          anomBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'anomBuildup',
            attribute: 'ice',
          },
        },
      },
      {
        dims: {
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            attribute: 'ice',
          },
        },
      },
      [0, 53, 'basic'],
      [0, 54, 'dodge'],
      [0, 55, 'dodge'],
      [0, 56, 'special'],
      [0, 57, 'special'],
      [0, 58, 'chain'],
      [0, 59, 'chain'],
      [0, 60, 'assist'],
      [0, 61, 'assist'],
      [0, 62, 'assist'],
      [2, 37, 'chain'],
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'electric',
            damageType1: 'elemental',
          },
        },
      },
      [0, 63, 'dodge'],
      {
        dims: {
          standardDmg: {
            et: 'display',
            qt: 'formula',
            q: 'standardDmg',
            skillType1: 'specialSkill',
            attribute: 'ice',
            damageType1: 'exSpecial',
          },
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            skillType1: 'specialSkill',
            attribute: 'ice',
            damageType1: 'exSpecial',
          },
          anomBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'anomBuildup',
            skillType1: 'specialSkill',
            attribute: 'ice',
            damageType1: 'exSpecial',
          },
        },
        skill: 'special',
      },
      [0, 64, 'assist'],
      {
        dims: {
          standardDmg: {
            et: 'display',
            qt: 'formula',
            q: 'standardDmg',
            skillType1: 'basicSkill',
            attribute: 'physical',
            damageType1: 'basic',
          },
          dazeBuildup: {
            et: 'display',
            qt: 'formula',
            q: 'dazeBuildup',
            skillType1: 'basicSkill',
            attribute: 'physical',
            damageType1: 'basic',
          },
          anomBuildup: {
            et: 'display',
            qt: 'formula',
            q: 'anomBuildup',
            skillType1: 'basicSkill',
            attribute: 'physical',
            damageType1: 'basic',
          },
        },
        skill: 'basic',
      },
      {
        dims: {
          standardDmg: {
            et: 'display',
            qt: 'formula',
            q: 'standardDmg',
            skillType1: 'specialSkill',
            attribute: 'physical',
            damageType1: 'exSpecial',
          },
          dazeBuildup: {
            et: 'display',
            qt: 'formula',
            q: 'dazeBuildup',
            skillType1: 'specialSkill',
            attribute: 'physical',
            damageType1: 'exSpecial',
          },
          anomBuildup: {
            et: 'display',
            qt: 'formula',
            q: 'anomBuildup',
            skillType1: 'specialSkill',
            attribute: 'physical',
            damageType1: 'exSpecial',
          },
        },
        skill: 'special',
      },
      [0, 65, 'special'],
      [0, 66, 'chain'],
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            damageType1: 'chain',
          },
        },
      },
      {
        dims: {
          anomalyDmg: {
            et: 'display',
            qt: 'formula',
            q: 'anomalyDmg',
            damageType1: 'disorder',
          },
        },
      },
      [0, 67, 'basic'],
      [0, 68, 'dodge'],
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'fire',
            damageType1: 'elemental',
          },
        },
      },
      [0, 69, 'basic'],
      [0, 70, 'special'],
      [0, 71, 'assist'],
      {
        dims: { sheerForce: { et: 'display', qt: 'combat', q: 'sheerForce' } },
      },
      {
        dims: {
          standardDmg: {
            et: 'display',
            qt: 'formula',
            q: 'standardDmg',
            skillType1: 'basicSkill',
            attribute: 'physical',
            damageType1: 'basic',
          },
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            skillType1: 'basicSkill',
            attribute: 'physical',
            damageType1: 'basic',
          },
          anomBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'anomBuildup',
            skillType1: 'basicSkill',
            attribute: 'physical',
            damageType1: 'basic',
          },
        },
        skill: 'basic',
      },
      {
        dims: {
          standardDmg: {
            et: 'display',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'fire',
            damageType1: 'elemental',
          },
        },
      },
      [1, 43, 'special'],
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'ice',
            damageType1: 'elemental',
          },
        },
      },
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'fire',
            damageType1: 'ult',
          },
        },
      },
      [0, 72, 'basic'],
      [0, 73, 'special'],
      [0, 74, 'special'],
      [0, 75, 'chain'],
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'fire',
            damageType1: 'exSpecial',
            damageType2: 'aftershock',
          },
        },
      },
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'fire',
            damageType1: 'exSpecial',
          },
        },
      },
      [0, 76, 'special'],
      {
        dims: {
          standardDmg: { et: 'display', qt: 'formula', q: 'standardDmg' },
        },
        overlays: { damageType1: true, damageType2: true },
      },
      {
        dims: {
          standardDmg: { et: 'display', qt: 'formula', q: 'standardDmg' },
        },
      },
      {
        dims: {
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            attribute: 'lumiflux',
          },
        },
      },
      {
        dims: {
          standardDmg: {
            et: 'display',
            qt: 'formula',
            q: 'standardDmg',
            damageType1: 'basic',
            skillType1: 'basicSkill',
          },
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            attribute: 'lumiflux',
            damageType1: 'basic',
            skillType1: 'basicSkill',
          },
          anomBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'anomBuildup',
            attribute: 'lumiflux',
            damageType1: 'basic',
            skillType1: 'basicSkill',
          },
        },
        skill: 'basic',
      },
      {
        dims: {
          standardDmg: {
            et: 'display',
            qt: 'formula',
            q: 'standardDmg',
            damageType1: 'dash',
            skillType1: 'dodgeSkill',
          },
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            attribute: 'lumiflux',
            damageType1: 'dash',
            skillType1: 'dodgeSkill',
          },
          anomBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'anomBuildup',
            attribute: 'lumiflux',
            damageType1: 'dash',
            skillType1: 'dodgeSkill',
          },
        },
        skill: 'dodge',
      },
      {
        dims: {
          standardDmg: {
            et: 'display',
            qt: 'formula',
            q: 'standardDmg',
            damageType1: 'dodgeCounter',
            skillType1: 'dodgeSkill',
          },
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            attribute: 'lumiflux',
            damageType1: 'dodgeCounter',
            skillType1: 'dodgeSkill',
          },
          anomBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'anomBuildup',
            attribute: 'lumiflux',
            damageType1: 'dodgeCounter',
            skillType1: 'dodgeSkill',
          },
        },
        skill: 'dodge',
      },
      {
        dims: {
          standardDmg: {
            et: 'display',
            qt: 'formula',
            q: 'standardDmg',
            damageType1: 'special',
            skillType1: 'specialSkill',
          },
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            attribute: 'lumiflux',
            damageType1: 'special',
            skillType1: 'specialSkill',
          },
          anomBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'anomBuildup',
            attribute: 'lumiflux',
            damageType1: 'special',
            skillType1: 'specialSkill',
          },
        },
        skill: 'special',
      },
      {
        dims: {
          standardDmg: {
            et: 'display',
            qt: 'formula',
            q: 'standardDmg',
            damageType1: 'exSpecial',
            skillType1: 'specialSkill',
          },
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            attribute: 'lumiflux',
            damageType1: 'exSpecial',
            skillType1: 'specialSkill',
          },
          anomBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'anomBuildup',
            attribute: 'lumiflux',
            damageType1: 'exSpecial',
            skillType1: 'specialSkill',
          },
        },
        skill: 'special',
      },
      {
        dims: {
          standardDmg: {
            et: 'display',
            qt: 'formula',
            q: 'standardDmg',
            damageType1: 'chain',
            skillType1: 'chainSkill',
          },
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            attribute: 'lumiflux',
            damageType1: 'chain',
            skillType1: 'chainSkill',
          },
          anomBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'anomBuildup',
            attribute: 'lumiflux',
            damageType1: 'chain',
            skillType1: 'chainSkill',
          },
        },
        skill: 'chain',
      },
      {
        dims: {
          standardDmg: {
            et: 'display',
            qt: 'formula',
            q: 'standardDmg',
            damageType1: 'ult',
            skillType1: 'chainSkill',
          },
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            attribute: 'lumiflux',
            damageType1: 'ult',
            skillType1: 'chainSkill',
          },
          anomBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'anomBuildup',
            attribute: 'lumiflux',
            damageType1: 'ult',
            skillType1: 'chainSkill',
          },
        },
        skill: 'chain',
      },
      {
        dims: {
          standardDmg: {
            et: 'display',
            qt: 'formula',
            q: 'standardDmg',
            damageType1: 'quickAssist',
            skillType1: 'assistSkill',
          },
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            attribute: 'lumiflux',
            damageType1: 'quickAssist',
            skillType1: 'assistSkill',
          },
          anomBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'anomBuildup',
            attribute: 'lumiflux',
            damageType1: 'quickAssist',
            skillType1: 'assistSkill',
          },
        },
        skill: 'assist',
      },
      {
        dims: {
          standardDmg: {
            et: 'display',
            qt: 'formula',
            q: 'standardDmg',
            damageType1: 'defensiveAssist',
            skillType1: 'assistSkill',
          },
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            attribute: 'lumiflux',
            damageType1: 'defensiveAssist',
            skillType1: 'assistSkill',
          },
          anomBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'anomBuildup',
            attribute: 'lumiflux',
            damageType1: 'defensiveAssist',
            skillType1: 'assistSkill',
          },
        },
        skill: 'assist',
      },
      {
        dims: {
          standardDmg: {
            et: 'display',
            qt: 'formula',
            q: 'standardDmg',
            damageType1: 'assistFollowUp',
            skillType1: 'assistSkill',
          },
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            attribute: 'lumiflux',
            damageType1: 'assistFollowUp',
            skillType1: 'assistSkill',
          },
          anomBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'anomBuildup',
            attribute: 'lumiflux',
            damageType1: 'assistFollowUp',
            skillType1: 'assistSkill',
          },
        },
        skill: 'assist',
      },
      {
        dims: {
          standardDmg: {
            et: 'display',
            qt: 'formula',
            q: 'standardDmg',
            damageType1: 'entrySkill',
            skillType1: 'assistSkill',
          },
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            attribute: 'lumiflux',
            damageType1: 'entrySkill',
            skillType1: 'assistSkill',
          },
          anomBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'anomBuildup',
            attribute: 'lumiflux',
            damageType1: 'entrySkill',
            skillType1: 'assistSkill',
          },
        },
        skill: 'assist',
      },
      {
        dims: {
          derivedDmg: {
            et: 'own',
            qt: 'formula',
            q: 'derivedDmg',
            attribute: 'lumiflux',
            damageType1: 'anomaly',
          },
        },
      },
      [0, 77, 'special'],
      [0, 78, 'assist'],
      [0, 79, 'assist'],
      [0, 80, 'assist'],
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'wind',
          },
        },
        overlays: { damageType1: true, damageType2: true },
      },
      {
        dims: {
          anomalyDmg: {
            et: 'own',
            qt: 'formula',
            q: 'anomalyDmg',
            attribute: 'wind',
            damageType1: 'anomaly',
          },
        },
      },
      {
        dims: {
          anomalyDmg: {
            et: 'own',
            qt: 'formula',
            q: 'anomalyDmg',
            attribute: 'wind',
            damageType1: 'disorder',
          },
        },
      },
      {
        dims: {
          anomBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'anomBuildup',
            attribute: 'wind',
          },
        },
      },
      {
        dims: {
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            attribute: 'wind',
          },
        },
      },
      [0, 81, 'basic'],
      [0, 82, 'dodge'],
      [0, 83, 'dodge'],
      [0, 84, 'special'],
      [0, 85, 'special'],
      [0, 86, 'chain'],
      [0, 87, 'chain'],
      [0, 88, 'assist'],
      [0, 89, 'assist'],
      [0, 90, 'assist'],
      [0, 91, 'assist'],
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            damageType1: 'elemental',
          },
        },
      },
      [0, 50, 'assist'],
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'wind',
          },
        },
      },
      [0, 92, 'assist'],
      [0, 93, 'special'],
      [0, 94, 'chain'],
      [0, 95, 'chain'],
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'electric',
            damageType1: 'aftershock',
          },
        },
      },
      {
        dims: {
          sheerDmg: {
            et: 'own',
            qt: 'formula',
            q: 'sheerDmg',
            attribute: 'physical',
            damageType1: 'sheer',
          },
        },
        overlays: { damageType1: true, damageType2: true },
      },
      [1, 0, 'basic'],
      [1, 2, 'dodge'],
      [1, 3, 'dodge'],
      [1, 4, 'special'],
      [1, 5, 'special'],
      [1, 6, 'chain'],
      [1, 7, 'chain'],
      [1, 8, 'assist'],
      [1, 9, 'assist'],
      [1, 10, 'assist'],
      {
        dims: {
          sharpDmg: {
            et: 'own',
            qt: 'formula',
            q: 'sharpDmg',
            attribute: 'fire',
          },
        },
        overlays: { damageType1: true, damageType2: true },
      },
      [4, 33, 'basic'],
      [4, 96, 'basic'],
      [4, 35, 'dodge'],
      [4, 34, 'dodge'],
      [4, 43, 'special'],
      [4, 36, 'special'],
      [4, 37, 'chain'],
      [4, 38, 'chain'],
      [4, 39, 'assist'],
      [4, 41, 'assist'],
      [4, 40, 'assist'],
      [4, 97, 'assist'],
      { dims: { derivedDmg: { et: 'own', qt: 'formula', q: 'derivedDmg' } } },
      [0, 98, 'basic'],
      {
        dims: {
          standardDmg: {
            et: 'display',
            qt: 'formula',
            q: 'standardDmg',
            damageType1: 'special',
            skillType1: 'specialSkill',
          },
          dazeBuildup: {
            et: 'display',
            qt: 'formula',
            q: 'dazeBuildup',
            damageType1: 'special',
            skillType1: 'specialSkill',
          },
          anomBuildup: {
            et: 'display',
            qt: 'formula',
            q: 'anomBuildup',
            damageType1: 'special',
            skillType1: 'specialSkill',
          },
        },
        skill: 'special',
      },
      [2, 84, 'special'],
      {
        dims: {
          derivedDmg: {
            et: 'own',
            qt: 'formula',
            q: 'derivedDmg',
            attribute: 'wind',
            damageType1: 'anomaly',
            damageType2: 'abloom',
          },
        },
      },
      {
        dims: {
          common_dmg_: { et: 'display', qt: 'combat', q: 'common_dmg_' },
        },
      },
      { dims: { anomMas: { et: 'display', qt: 'combat', q: 'anomMas' } } },
      {
        dims: {
          standardDmg: {
            et: 'display',
            qt: 'formula',
            q: 'standardDmg',
            skillType1: 'assistSkill',
            attribute: 'ether',
            damageType1: 'quickAssist',
          },
          dazeBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'dazeBuildup',
            skillType1: 'assistSkill',
            attribute: 'ether',
            damageType1: 'quickAssist',
          },
          anomBuildup: {
            et: 'own',
            qt: 'formula',
            q: 'anomBuildup',
            skillType1: 'assistSkill',
            attribute: 'ether',
            damageType1: 'quickAssist',
          },
        },
        skill: 'assist',
      },
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'ether',
            damageType1: 'basic',
          },
        },
      },
      [0, 99, 'assist'],
      {
        dims: {
          sheerDmg: {
            et: 'own',
            qt: 'formula',
            q: 'sheerDmg',
            attribute: 'ice',
            damageType1: 'sheer',
          },
        },
        overlays: { damageType1: true, damageType2: true },
      },
      [1, 53, 'basic'],
      [1, 54, 'dodge'],
      [1, 55, 'dodge'],
      [1, 56, 'special'],
      [1, 57, 'special'],
      [1, 58, 'chain'],
      [1, 59, 'chain'],
      [1, 60, 'assist'],
      [1, 61, 'assist'],
      [1, 62, 'assist'],
      {
        dims: {
          sheerDmg: {
            et: 'own',
            qt: 'formula',
            q: 'sheerDmg',
            attribute: 'ether',
            damageType1: 'sheer',
          },
        },
        overlays: { damageType1: true, damageType2: true },
      },
      [1, 23, 'basic'],
      [1, 24, 'dodge'],
      [1, 25, 'dodge'],
      [1, 26, 'special'],
      [1, 27, 'special'],
      [1, 28, 'chain'],
      [1, 29, 'chain'],
      [1, 30, 'assist'],
      [1, 31, 'assist'],
      [1, 32, 'assist'],
      {
        dims: {
          sheerDmg: {
            et: 'own',
            qt: 'formula',
            q: 'sheerDmg',
            attribute: 'ether',
            damageType1: 'elemental',
          },
        },
      },
      {
        dims: {
          sheerDmg: {
            et: 'own',
            qt: 'formula',
            q: 'sheerDmg',
            attribute: 'ether',
            damageType1: 'exSpecial',
          },
        },
      },
      [0, 100, 'basic'],
      {
        dims: {
          standardDmg: {
            et: 'display',
            qt: 'formula',
            q: 'standardDmg',
            skillType1: 'basicSkill',
            damageType1: 'basic',
          },
          dazeBuildup: {
            et: 'display',
            qt: 'formula',
            q: 'dazeBuildup',
            skillType1: 'basicSkill',
            damageType1: 'basic',
          },
          anomBuildup: {
            et: 'display',
            qt: 'formula',
            q: 'anomBuildup',
            skillType1: 'basicSkill',
            damageType1: 'basic',
          },
        },
        skill: 'basic',
      },
      [2, 10, 'assist'],
      [0, 101, 'assist'],
      {
        dims: {
          standardDmg: {
            et: 'own',
            qt: 'formula',
            q: 'standardDmg',
            attribute: 'ether',
            damageType1: 'elemental',
          },
        },
      },
    ],
  },
  sheets: targetIndex.sheets,
})
