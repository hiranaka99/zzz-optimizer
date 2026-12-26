import { z } from 'zod'
import {
  zodArray,
  zodBoolean,
  zodBoundedNumber,
  zodClampedNumber,
  zodEnumWithDefault,
  zodFilteredArray,
  zodNumericLiteralWithDefault,
  zodString,
  zodTypedRecord,
} from './zodSchemas'

describe('zodSchemas utilities', () => {
  describe('zodEnumWithDefault', () => {
    const schema = zodEnumWithDefault(['a', 'b', 'c'] as const, 'a')

    it('should return default for invalid values', () => {
      expect(schema.parse('invalid')).toBe('a')
      expect(schema.parse(123)).toBe('a')
      expect(schema.parse(null)).toBe('a')
    })
  })

  describe('zodBoundedNumber', () => {
    const schema = zodBoundedNumber(0, 100, 50)

    it('should return fallback for out-of-bounds values', () => {
      expect(schema.parse(-1)).toBe(50)
      expect(schema.parse(101)).toBe(50)
    })

    it('should return fallback for non-finite values', () => {
      expect(schema.parse('string')).toBe(50)
      expect(schema.parse(Number.NaN)).toBe(50)
      expect(schema.parse(Number.POSITIVE_INFINITY)).toBe(50)
    })
  })

  describe('zodClampedNumber', () => {
    const schema = zodClampedNumber(0, 100, 50)

    it('should clamp out-of-bounds values to min/max', () => {
      expect(schema.parse(-10)).toBe(0)
      expect(schema.parse(150)).toBe(100)
    })

    it('should return fallback for non-finite values', () => {
      expect(schema.parse('string')).toBe(50)
      expect(schema.parse(Number.NaN)).toBe(50)
    })
  })

  describe('zodBoolean', () => {
    it('should return default for non-boolean', () => {
      expect(zodBoolean().parse(1)).toBe(false)
      expect(zodBoolean().parse('true')).toBe(false)
      expect(zodBoolean(true).parse('string')).toBe(true)
    })
  })

  describe('zodFilteredArray', () => {
    const validKeys = ['a', 'b', 'c'] as const

    it('should filter out invalid values from array', () => {
      const schema = zodFilteredArray(validKeys)
      expect(schema.parse(['a', 'invalid', 'b'])).toEqual(['a', 'b'])
    })

    it('should return default for non-array input', () => {
      expect(zodFilteredArray(validKeys).parse(null)).toEqual(['a', 'b', 'c'])
      expect(zodFilteredArray(validKeys, []).parse(null)).toEqual([])
    })
  })

  describe('zodNumericLiteralWithDefault', () => {
    const schema = zodNumericLiteralWithDefault([1, 2, 3, 4, 5] as const, 3)

    it('should return default for values not in allowed list', () => {
      expect(schema.parse(0)).toBe(3)
      expect(schema.parse(6)).toBe(3)
      expect(schema.parse('1')).toBe(3)
    })
  })

  describe('zodString', () => {
    it('should return fallback for non-string values', () => {
      expect(zodString().parse(123)).toBe('')
      expect(zodString('default').parse(null)).toBe('default')
    })
  })

  describe('zodArray', () => {
    const itemSchema = z.object({ id: z.number() })

    it('should return fallback for non-array input', () => {
      expect(zodArray(itemSchema).parse(null)).toEqual([])
      expect(zodArray(itemSchema, [{ id: 0 }]).parse('string')).toEqual([
        { id: 0 },
      ])
    })
  })

  describe('zodTypedRecord', () => {
    const keys = ['first', 'second', 'third'] as const
    const schema = zodTypedRecord(keys, z.string().optional())

    it('should create object schema with all specified keys', () => {
      const result = schema.parse({ first: 'a', second: 'b', third: 'c' })
      expect(result).toEqual({ first: 'a', second: 'b', third: 'c' })
    })

    it('should apply value schema to each key', () => {
      const result = schema.parse({ first: 'a' })
      expect(result).toEqual({
        first: 'a',
        second: undefined,
        third: undefined,
      })
    })

    it('should infer correct type', () => {
      type Result = z.infer<typeof schema>
      const typeCheck: Result = { first: 'a', second: undefined, third: 'c' }
      expect(typeCheck.first).toBe('a')
    })
  })
})
