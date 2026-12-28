// WARNING: Generated file, do not modify
import { expandCatalog } from '../compactCatalog'
import { targetIndex } from './targetIndex'

export const formulaCatalog = expandCatalog({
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
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'basic',
        skillType1: 'basicSkill',
      },
      skill: 'basic',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        damageType1: 'basic',
        attribute: 'physical',
        skillType1: 'basicSkill',
      },
      skill: 'basic',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'dash',
        skillType1: 'dodgeSkill',
      },
      skill: 'dodge',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'dodgeCounter',
        skillType1: 'dodgeSkill',
      },
      skill: 'dodge',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'special',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'exSpecial',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'chain',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'ult',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'quickAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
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
    { dims: { final: { et: 'own', qt: 'final', q: 'impact', sheet: 'agg' } } },
    {
      dims: {
        final: { et: 'own', qt: 'final', q: 'sheerForce', sheet: 'agg' },
      },
    },
    { dims: { final: { et: 'own', qt: 'final', q: 'crit_', sheet: 'agg' } } },
    {
      dims: { final: { et: 'own', qt: 'final', q: 'crit_dmg_', sheet: 'agg' } },
    },
    {
      dims: {
        final: { et: 'own', qt: 'final', q: 'laceration_dmg_', sheet: 'agg' },
      },
    },
    { dims: { final: { et: 'own', qt: 'final', q: 'pen_', sheet: 'agg' } } },
    { dims: { final: { et: 'own', qt: 'final', q: 'pen', sheet: 'agg' } } },
    {
      dims: { final: { et: 'own', qt: 'final', q: 'enerRegen', sheet: 'agg' } },
    },
    {
      dims: { final: { et: 'own', qt: 'final', q: 'anomProf', sheet: 'agg' } },
    },
    { dims: { final: { et: 'own', qt: 'final', q: 'anomMas', sheet: 'agg' } } },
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
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'basic',
        skillType1: 'basicSkill',
      },
      skill: 'basic',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        damageType1: 'dash',
        attribute: 'physical',
        skillType1: 'dodgeSkill',
      },
      skill: 'dodge',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'dodgeCounter',
        skillType1: 'dodgeSkill',
      },
      skill: 'dodge',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'special',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'exSpecial',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'chain',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'ult',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'quickAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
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
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        damageType1: 'dodgeCounter',
        attribute: 'physical',
        skillType1: 'dodgeSkill',
      },
      skill: 'dodge',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        damageType1: 'quickAssist',
        attribute: 'physical',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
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
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'basic',
        skillType1: 'basicSkill',
      },
      skill: 'basic',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'dash',
        skillType1: 'dodgeSkill',
      },
      skill: 'dodge',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'dodgeCounter',
        skillType1: 'dodgeSkill',
      },
      skill: 'dodge',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'special',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'exSpecial',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'chain',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: { attribute: 'ether', damageType1: 'ult', skillType1: 'chainSkill' },
      skill: 'chain',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'quickAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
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
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'basic',
        skillType1: 'basicSkill',
      },
      skill: 'basic',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'dodgeCounter',
        skillType1: 'dodgeSkill',
      },
      skill: 'dodge',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: { attribute: 'fire', damageType1: 'dash', skillType1: 'dodgeSkill' },
      skill: 'dodge',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'exSpecial',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'chain',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: { attribute: 'fire', damageType1: 'ult', skillType1: 'chainSkill' },
      skill: 'chain',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'quickAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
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
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'dodgeCounter',
        skillType1: 'dodgeSkill',
      },
      skill: 'dodge',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        damageType1: 'special',
        attribute: 'physical',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'exSpecial',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'chain',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: { attribute: 'fire', damageType1: 'ult', skillType1: 'chainSkill' },
      skill: 'chain',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'quickAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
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
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'basic',
        skillType1: 'basicSkill',
      },
      skill: 'basic',
    },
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
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: { attribute: 'fire', damageType1: 'dash', skillType1: 'dodgeSkill' },
      skill: 'dodge',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'special',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['standardDmg'],
      tag: { attribute: 'fire', skillType1: 'assistSkill' },
      skill: 'assist',
    },
    {
      dimensions: ['anomBuildup'],
      tag: { attribute: 'fire', skillType1: 'assistSkill' },
      skill: 'assist',
    },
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
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        damageType1: 'exSpecial',
        attribute: 'physical',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        damageType1: 'assistFollowUp',
        attribute: 'physical',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'counterAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'dash',
        skillType1: 'dodgeSkill',
      },
      skill: 'dodge',
    },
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
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'basic',
        skillType1: 'basicSkill',
      },
      skill: 'basic',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'dash',
        skillType1: 'dodgeSkill',
      },
      skill: 'dodge',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'dodgeCounter',
        skillType1: 'dodgeSkill',
      },
      skill: 'dodge',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'special',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'exSpecial',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'maim',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'chain',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'ult',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'quickAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'counterAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        damageType1: 'chain',
        attribute: 'physical',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        damageType1: 'ult',
        attribute: 'physical',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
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
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: { attribute: 'ice', damageType1: 'basic', skillType1: 'basicSkill' },
      skill: 'basic',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: { attribute: 'ice', damageType1: 'dash', skillType1: 'dodgeSkill' },
      skill: 'dodge',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ice',
        damageType1: 'dodgeCounter',
        skillType1: 'dodgeSkill',
      },
      skill: 'dodge',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ice',
        damageType1: 'special',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ice',
        damageType1: 'exSpecial',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: { attribute: 'ice', damageType1: 'chain', skillType1: 'chainSkill' },
      skill: 'chain',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: { attribute: 'ice', damageType1: 'ult', skillType1: 'chainSkill' },
      skill: 'chain',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ice',
        damageType1: 'quickAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ice',
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ice',
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg'],
      tag: {
        attribute: 'fire',
        damageType1: 'chain',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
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
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: { attribute: 'ice', damageType1: 'basic', skillType1: 'dodgeSkill' },
      skill: 'dodge',
    },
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
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ice',
        damageType1: 'basic',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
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
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'exSpecial',
        damageType2: 'dash',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'chain',
        damageType2: 'aftershock',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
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
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'basic',
        damageType2: 'aftershock',
        skillType1: 'basicSkill',
      },
      skill: 'basic',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'special',
        damageType2: 'aftershock',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'quickAssist',
        damageType2: 'aftershock',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    { dims: { sheerForce: { et: 'display', qt: 'combat', q: 'sheerForce' } } },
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
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'special',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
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
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'basic',
        damageType2: 'aftershock',
        skillType1: 'basicSkill',
      },
      skill: 'basic',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'special',
        damageType2: 'aftershock',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'exSpecial',
        damageType2: 'aftershock',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'ult',
        damageType2: 'aftershock',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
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
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        damageType1: 'special',
        damageType2: 'aftershock',
        attribute: 'physical',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dims: { standardDmg: { et: 'display', qt: 'formula', q: 'standardDmg' } },
      overlays: { damageType1: true, damageType2: true },
    },
    {
      dims: { standardDmg: { et: 'display', qt: 'formula', q: 'standardDmg' } },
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
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'exSpecial',
        damageType2: 'aftershock',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'entrySkill',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'counterAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'assistFollowUp',
        damageType2: 'aftershock',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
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
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'wind',
        damageType1: 'basic',
        skillType1: 'basicSkill',
      },
      skill: 'basic',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: { attribute: 'wind', damageType1: 'dash', skillType1: 'dodgeSkill' },
      skill: 'dodge',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'wind',
        damageType1: 'dodgeCounter',
        skillType1: 'dodgeSkill',
      },
      skill: 'dodge',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'wind',
        damageType1: 'special',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'wind',
        damageType1: 'exSpecial',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'wind',
        damageType1: 'chain',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: { attribute: 'wind', damageType1: 'ult', skillType1: 'chainSkill' },
      skill: 'chain',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'wind',
        damageType1: 'basic',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'wind',
        damageType1: 'quickAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'wind',
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'wind',
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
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
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'counterAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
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
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'wind',
        damageType1: 'entrySkill',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'special',
        damageType2: 'aftershock',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'chain',
        damageType2: 'aftershock',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'ult',
        damageType2: 'aftershock',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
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
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'basic',
        skillType1: 'basicSkill',
      },
      skill: 'basic',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'dash',
        skillType1: 'dodgeSkill',
      },
      skill: 'dodge',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'dodgeCounter',
        skillType1: 'dodgeSkill',
      },
      skill: 'dodge',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'special',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'exSpecial',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'chain',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'ult',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'quickAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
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
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'basic',
        skillType1: 'basicSkill',
      },
      skill: 'basic',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: { attribute: 'fire', damageType1: 'maim', skillType1: 'basicSkill' },
      skill: 'basic',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: { attribute: 'fire', damageType1: 'dash', skillType1: 'dodgeSkill' },
      skill: 'dodge',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'dodgeCounter',
        skillType1: 'dodgeSkill',
      },
      skill: 'dodge',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'special',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'exSpecial',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'chain',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: { attribute: 'fire', damageType1: 'ult', skillType1: 'chainSkill' },
      skill: 'chain',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'quickAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['sharpDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'fire',
        damageType1: 'counterAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    { dims: { derivedDmg: { et: 'own', qt: 'formula', q: 'derivedDmg' } } },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'electric',
        damageType1: 'basic',
        damageType2: 'aftershock',
        skillType1: 'basicSkill',
      },
      skill: 'basic',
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
    {
      dimensions: ['standardDmg'],
      tag: {
        attribute: 'wind',
        damageType1: 'special',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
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
      dims: { common_dmg_: { et: 'display', qt: 'combat', q: 'common_dmg_' } },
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
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'physical',
        damageType1: 'entrySkill',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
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
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: { attribute: 'ice', damageType1: 'basic', skillType1: 'basicSkill' },
      skill: 'basic',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: { attribute: 'ice', damageType1: 'dash', skillType1: 'dodgeSkill' },
      skill: 'dodge',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ice',
        damageType1: 'dodgeCounter',
        skillType1: 'dodgeSkill',
      },
      skill: 'dodge',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ice',
        damageType1: 'special',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ice',
        damageType1: 'exSpecial',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: { attribute: 'ice', damageType1: 'chain', skillType1: 'chainSkill' },
      skill: 'chain',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: { attribute: 'ice', damageType1: 'ult', skillType1: 'chainSkill' },
      skill: 'chain',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ice',
        damageType1: 'quickAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ice',
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ice',
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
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
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'basic',
        skillType1: 'basicSkill',
      },
      skill: 'basic',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'dash',
        skillType1: 'dodgeSkill',
      },
      skill: 'dodge',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'dodgeCounter',
        skillType1: 'dodgeSkill',
      },
      skill: 'dodge',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'special',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'exSpecial',
        skillType1: 'specialSkill',
      },
      skill: 'special',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'chain',
        skillType1: 'chainSkill',
      },
      skill: 'chain',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: { attribute: 'ether', damageType1: 'ult', skillType1: 'chainSkill' },
      skill: 'chain',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'quickAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['sheerDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ether',
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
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
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        damageType1: 'basic',
        damageType2: 'aftershock',
        attribute: 'physical',
        skillType1: 'basicSkill',
      },
      skill: 'basic',
    },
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
    {
      dimensions: ['standardDmg'],
      tag: {
        attribute: 'physical',
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      skill: 'assist',
    },
    {
      dimensions: ['standardDmg', 'dazeBuildup', 'anomBuildup'],
      tag: {
        attribute: 'ice',
        damageType1: 'entrySkill',
        skillType1: 'assistSkill',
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
          damageType1: 'elemental',
        },
      },
    },
  ],
  sheets: targetIndex.sheets,
})
