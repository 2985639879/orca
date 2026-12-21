import { describe, expect, it } from 'vitest'
import { selectedRuntimeEnvironmentId } from './runtime-selection-read'

describe('selectedRuntimeEnvironmentId', () => {
  it('normalizes the stored runtime selection without inventing a local id', () => {
    expect(selectedRuntimeEnvironmentId(null)).toBeNull()
    expect(selectedRuntimeEnvironmentId({ activeRuntimeEnvironmentId: '  server-a  ' })).toBe(
      'server-a'
    )
    expect(selectedRuntimeEnvironmentId({ activeRuntimeEnvironmentId: '   ' })).toBeNull()
  })
})
