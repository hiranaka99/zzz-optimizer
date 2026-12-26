import { conditionalEntries, wengineTagMapNodeEntries } from '../..'
import { listedTargetValue } from './listedTargetValue'
import { squadCalculator } from './testSquad'

// 3.4 wengine_OdeOfResurrectedWings_gen.json phaseDescs. At W1 the squad gains
// 30% DMG Bonus and the wearer's Anomaly DMG a separate 20%. Vivian has no
// other DMG Bonus here, and only her own Core Passive triggers Abloom (3.4
// char_Vivian_gen.json core).
it.each([
  ['anomalyDmgInst', 1.3 * 1.2],
  ['coreAbloomDmg', 1.3 * 1.2],
  ['disorderDmgInst_ether', 1.3],
] as const)('raises the wearer’s %s by ×%f', (hit, factor) => {
  const key = 'OdeOfResurrectedWings'
  const damage = (refringeTriggered: number) =>
    listedTargetValue(
      squadCalculator([
        {
          key: 'Vivian',
          conds: { abloom: 1 },
          stats: [
            ...wengineTagMapNodeEntries({
              key,
              level: 60,
              modification: 5,
              phase: 1,
            }),
            conditionalEntries(
              key,
              'Vivian',
              null
            )('refringeTriggered', refringeTriggered),
          ],
        },
      ]),
      'Vivian',
      hit
    )
  const off = damage(0)
  expect(off).toBeGreaterThan(0)
  expect(damage(1) / off).toBeCloseTo(factor, 8)
})
