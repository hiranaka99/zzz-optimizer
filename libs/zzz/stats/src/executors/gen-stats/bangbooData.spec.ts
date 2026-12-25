import { bangbooSkillParams } from './src/bangbooData'

const params = (...levels: string[]) =>
  bangbooSkillParams(levels.map((param) => ({ param })))

it('reads each number of a skill, and both numbers of a level formula', () => {
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/bangboo/53017.json#L249
  expect(
    params('[20 + Bangboo Level × 1.2]|10s', '[25 + Bangboo Level × 1.4]|10s')
  ).toEqual([{ params: [20, 1.2, 10] }, { params: [25, 1.4, 10] }])
  expect(params('2|50|15%')).toEqual([{ params: [2, 50, 0.15] }])
  expect(params('18.8% HP|24s')).toEqual([{ params: [0.188, 24] }])
})

it('leaves out the Bangboo’s own DMG, which is only a reference', () => {
  expect(params('{Skill:5402401, Prop:1001}|25s')).toEqual([{ params: [25] }])
})

it.each([
  '[20 + Bangboo Level × 1.2 + 3]',
  '[20 + Agent Level × 1.2]',
  '20 + 1.2',
  '{Skill:5402401, Prop:1001}*3',
  '3 stacks',
  '',
])('fails on a shape that it doesn’t know: %s', (param) => {
  expect(() => params(`50|${param}`)).toThrow('Unknown Bangboo parameter')
})

it('fails if the levels of a skill list different things', () => {
  expect(() => params('2|50', '50')).toThrow('differ between levels')
  expect(() => params('2|50', '2|50%')).toThrow('differ between levels')
  expect(() => params('50', '[20 + Bangboo Level × 1.2]')).toThrow(
    'differ between levels'
  )
})
