import { describe, expect, it, jest } from '@jest/globals'
import type { Connection } from 'mongoose'

import { invalidateAssemblyAccessCache } from './assemblyAccessCache'
import { assemblyAccessHook } from './assemblyAccessHook'

function makeConnection(toArrayImpl: () => Promise<unknown[]>) {
  const toArray = jest
    .fn<() => Promise<unknown[]>>()
    .mockImplementation(toArrayImpl)
  const find = jest.fn().mockReturnValue({ toArray })
  return {
    connection: {
      collection: jest.fn().mockReturnValue({ find }),
    } as unknown as Connection,
    find,
  }
}

describe('assemblyAccessHook', () => {
  it('turns assemblyAccess documents into a Map', async () => {
    invalidateAssemblyAccessCache()
    const { connection } = makeConnection(() =>
      Promise.resolve([
        { email: 'alice@example.com', assemblies: '*' },
        { email: 'bob@example.com', assemblies: ['assembly-1', 'assembly-2'] },
      ]),
    )
    const result = await assemblyAccessHook(undefined, { connection })
    expect(result).toEqual(
      new Map([
        ['alice@example.com', '*'],
        ['bob@example.com', ['assembly-1', 'assembly-2']],
      ]),
    )
  })

  it('caches the result within the TTL window', async () => {
    invalidateAssemblyAccessCache()
    const { connection, find } = makeConnection(() => Promise.resolve([]))
    await assemblyAccessHook(undefined, { connection })
    await assemblyAccessHook(undefined, { connection })
    expect(find).toHaveBeenCalledTimes(1)
  })

  it('re-queries immediately after an explicit cache bust', async () => {
    invalidateAssemblyAccessCache()
    const { connection, find } = makeConnection(() => Promise.resolve([]))
    await assemblyAccessHook(undefined, { connection })
    invalidateAssemblyAccessCache()
    await assemblyAccessHook(undefined, { connection })
    expect(find).toHaveBeenCalledTimes(2)
  })

  it('de-duplicates concurrent calls on a cold cache into one query', async () => {
    invalidateAssemblyAccessCache()
    const { connection, find } = makeConnection(() => Promise.resolve([]))
    await Promise.all([
      assemblyAccessHook(undefined, { connection }),
      assemblyAccessHook(undefined, { connection }),
      assemblyAccessHook(undefined, { connection }),
    ])
    expect(find).toHaveBeenCalledTimes(1)
  })
})
