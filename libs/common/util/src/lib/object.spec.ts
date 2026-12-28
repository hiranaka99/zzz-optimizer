import { ObjNotMatchError, verifyObjKeys } from './object'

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
