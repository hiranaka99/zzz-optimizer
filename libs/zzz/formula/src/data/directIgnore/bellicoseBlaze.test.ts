import { conditionalEntries } from '../util'
import {
  anomalySquad,
  anomalySquadHits,
  defGain,
  testDirectIgnores,
  wengine,
  windswept,
} from './testIgnoreTable'

// HakushinData weapon/14130.json (3.4), phase 1. The hook is linked in the sheet
testDirectIgnores([
  {
    source: 'Bellicose Blaze',
    listed: ['Billy', 'cond_fire_aftershock_defIgn_', 2 * 0.15],
    squad: () =>
      anomalySquad({ key: 'Billy', stats: wengine('BellicoseBlaze') }),
    extra: (on) => [
      windswept,
      conditionalEntries(
        'BellicoseBlaze',
        'Billy',
        null
      )('fire_aftershocks', on ? 2 : 0),
    ],
    // Neither Fire nor an Aftershock
    direct: [
      ['Billy', 'standardDmgInst', defGain(0.3)],
      ['Billy', 'BasicAttackFullFirepower_0', defGain(0.3)],
      ['Phoenix', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Billy', 'physical'),
  },
])
