import {
  crawlObject,
  getObjectKeysRecursive,
  layeredAssignment,
  ObjNotMatchError,
  verifyObjKeys,
} from './object'

test('crawlObject', () => {
  const obj = { a: { b: { c: 'Test', c1: false }, b1: null }, a1: {} }
  const calls: unknown[] = []
  crawlObject(
    obj,
    [],
    (t) => t === 'Test',
    (o, keys) => calls.push([o, keys])
  )
  expect(calls).toEqual([['Test', ['a', 'b', 'c']]])
})

test('layeredAssignment', () => {
  const obj = {}
  const keys = ['a', 'b', 'c', 'd']
  const expected = { a: { b: { c: { d: 'test' } } } }
  expect(layeredAssignment(obj, keys, 'test')).toEqual(expected)
})

describe('getObjectKeysRecursive', () => {
  test('should get keys', () => {
    const obj = { a: { b: { c: 3 }, d: 'e' } }
    expect(getObjectKeysRecursive(obj).sort()).toEqual(
      ['a', 'b', 'c', 'd', 'e'].sort()
    )
  })
  test('should handle string', () => {
    expect(getObjectKeysRecursive('test').sort()).toEqual(['test'].sort())
  })
})

describe('verifyObjKeys', () => {
  test.each([
    ['extra keys', { a: '1', b: '2' }, ['a'], ['b'], []],
    ['missing keys', { a: '1' }, ['a', 'b'], [], ['b']],
    [
      'both missing and extra keys',
      { a: '1', c: '2' },
      ['a', 'b'],
      ['c'],
      ['b'],
    ],
  ] as const)(
    'should fail with %s',
    (_name, obj, keys, extraKeys, missingKeys) => {
      expect.assertions(3)
      try {
        verifyObjKeys(obj, keys)
      } catch (err) {
        expect(err).toBeInstanceOf(ObjNotMatchError)
        if (err instanceof ObjNotMatchError) {
          expect(err.extraKeys).toEqual(extraKeys)
          expect(err.missingKeys).toEqual(missingKeys)
        }
      }
    }
  )
  test('should succeed', () => {
    const obj = { a: '1', c: '2' }
    const keys = ['a', 'c']
    expect(() => verifyObjKeys(obj, keys)).not.toThrow()
  })
})
