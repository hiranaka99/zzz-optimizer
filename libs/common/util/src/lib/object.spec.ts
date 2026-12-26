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

describe('verifyObjKeys ', () => {
  test('should fail with extra keys', () => {
    const obj = { a: '1', b: '2' }
    const keys = ['a']
    expect.assertions(3)
    try {
      verifyObjKeys(obj, keys)
    } catch (err) {
      expect(err instanceof ObjNotMatchError).toBeTruthy()
      if (err instanceof ObjNotMatchError) {
        expect(err.extraKeys.join()).toBe('b')
        expect(err.missingKeys.join()).toBe('')
      }
    }
  })
  test('should fail with missing keys', () => {
    const obj = { a: '1' }
    const keys = ['a', 'b']
    expect.assertions(3)
    try {
      verifyObjKeys(obj, keys)
    } catch (err) {
      expect(err instanceof ObjNotMatchError).toBeTruthy()
      if (err instanceof ObjNotMatchError) {
        expect(err.extraKeys.join()).toBe('')
        expect(err.missingKeys.join()).toBe('b')
      }
    }
  })
  test('should fail with both missing and extra keys', () => {
    const obj = { a: '1', c: '2' }
    const keys = ['a', 'b']
    expect.assertions(3)
    try {
      verifyObjKeys(obj, keys)
    } catch (err) {
      expect(err instanceof ObjNotMatchError).toBeTruthy()
      if (err instanceof ObjNotMatchError) {
        expect(err.extraKeys.join()).toBe('c')
        expect(err.missingKeys.join()).toBe('b')
      }
    }
  })
  test('should succeed', () => {
    const obj = { a: '1', c: '2' }
    const keys = ['a', 'c']
    expect(() => verifyObjKeys(obj, keys)).not.toThrow()
  })
})
