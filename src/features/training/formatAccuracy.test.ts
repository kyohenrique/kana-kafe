import { describe, expect, it } from 'vitest'
import { formatAccuracy } from './formatAccuracy'

describe('accuracy display', () => {
  it.each([
    [0, 208, '0%'],
    [1, 208, '1%'],
    [1, 3, '33%'],
    [2, 3, '67%'],
    [9, 10, '90%'],
    [207, 208, '99%'],
    [208, 208, '100%'],
  ])('shows %i of %i as %s', (correct, total, expected) => {
    for (const language of ['pt', 'en'])
      expect(formatAccuracy((correct / total) * 100, language)).toBe(expected)
  })
})
