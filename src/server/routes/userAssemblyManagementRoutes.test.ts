import { describe, expect, it, jest } from '@jest/globals'
import type { Request, Response } from 'express'
import type { Connection } from 'mongoose'

import { getAssemblyAccessMap } from '../assemblyAccessCache'

import { buildUserAssemblyManagementRoutes } from './userAssemblyManagementRoutes'

function makeResponse() {
  const res = {
    status: jest.fn(),
    json: jest.fn(),
    end: jest.fn(),
  }
  res.status.mockReturnValue(res)
  res.json.mockReturnValue(res)
  res.end.mockReturnValue(res)
  return res as unknown as Response & {
    status: jest.Mock
    json: jest.Mock
    end: jest.Mock
  }
}

function makeAssemblyAccessCollection(
  overrides: Record<string, jest.Mock> = {},
) {
  return {
    createIndex: jest.fn<() => Promise<void>>().mockResolvedValue(),
    ...overrides,
  }
}

function makeConnection(collections: {
  users?: Record<string, jest.Mock>
  assemblyAccess?: Record<string, jest.Mock>
}) {
  return {
    collection: jest.fn((name: string) => {
      if (name === 'users') {
        return collections.users ?? {}
      }
      if (name === 'assemblyAccess') {
        return makeAssemblyAccessCollection(collections.assemblyAccess)
      }
      throw new Error(`Unexpected collection "${name}"`)
    }),
  } as unknown as Connection
}

function getRoute(
  routes: ReturnType<typeof buildUserAssemblyManagementRoutes>,
  method: string,
  path: string,
) {
  const route = routes.find((r) => r.method === method && r.path === path)
  if (!route) {
    throw new Error(`No route registered for ${method} ${path}`)
  }
  return route
}

const USERS_PATH = '/apollo-user-assembly-management/users'
const GRANTS_PATH = '/apollo-user-assembly-management/grants'

describe('buildUserAssemblyManagementRoutes', () => {
  it('registers GET users and GET/POST/PATCH/DELETE grants', () => {
    const routes = buildUserAssemblyManagementRoutes(makeConnection({}))
    expect(routes.map((r) => `${r.method} ${r.path}`)).toEqual([
      `GET ${USERS_PATH}`,
      `GET ${GRANTS_PATH}`,
      `POST ${GRANTS_PATH}`,
      `PATCH ${GRANTS_PATH}`,
      `DELETE ${GRANTS_PATH}`,
    ])
  })

  it('rejects non-admin requests with 403 on every route', async () => {
    const routes = buildUserAssemblyManagementRoutes(makeConnection({}))
    const req = { user: { role: 'user' } } as unknown as Request
    for (const route of routes) {
      const res = makeResponse()
      await route.handler(req, res)
      expect(res.status).toHaveBeenCalledWith(403)
    }
  })

  it('lists users for an admin, read-only', async () => {
    const toArray = jest
      .fn<() => Promise<unknown[]>>()
      .mockResolvedValue([{ _id: '1', username: 'a', email: 'a@example.com' }])
    const find = jest.fn().mockReturnValue({ toArray })
    const routes = buildUserAssemblyManagementRoutes(
      makeConnection({ users: { find } }),
    )
    const res = makeResponse()
    const req = { user: { role: 'admin' } } as unknown as Request
    await getRoute(routes, 'GET', USERS_PATH).handler(req, res)
    expect(res.json).toHaveBeenCalledWith([
      { _id: '1', username: 'a', email: 'a@example.com' },
    ])
  })

  it('lists grants for an admin', async () => {
    const toArray = jest
      .fn<() => Promise<unknown[]>>()
      .mockResolvedValue([
        { _id: '1', email: 'a@example.com', assemblies: '*' },
      ])
    const find = jest.fn().mockReturnValue({ toArray })
    const routes = buildUserAssemblyManagementRoutes(
      makeConnection({ assemblyAccess: { find } }),
    )
    const res = makeResponse()
    const req = { user: { role: 'admin' } } as unknown as Request
    await getRoute(routes, 'GET', GRANTS_PATH).handler(req, res)
    expect(res.json).toHaveBeenCalledWith([
      { _id: '1', email: 'a@example.com', assemblies: '*' },
    ])
  })

  it('rejects creating a grant without email', async () => {
    const routes = buildUserAssemblyManagementRoutes(makeConnection({}))
    const res = makeResponse()
    const req = {
      user: { role: 'admin' },
      body: { assemblies: '*' },
    } as unknown as Request
    await getRoute(routes, 'POST', GRANTS_PATH).handler(req, res)
    expect(res.status).toHaveBeenCalledWith(400)
  })

  it('rejects creating a grant with an invalid assemblies shape', async () => {
    const routes = buildUserAssemblyManagementRoutes(makeConnection({}))
    const res = makeResponse()
    const req = {
      user: { role: 'admin' },
      body: { email: 'a@example.com', assemblies: { not: 'valid' } },
    } as unknown as Request
    await getRoute(routes, 'POST', GRANTS_PATH).handler(req, res)
    expect(res.status).toHaveBeenCalledWith(400)
  })

  it('rejects creating a grant for an email with no matching user', async () => {
    const findOne = jest.fn<() => Promise<unknown>>().mockResolvedValue(null)
    const routes = buildUserAssemblyManagementRoutes(
      makeConnection({ users: { findOne } }),
    )
    const res = makeResponse()
    const req = {
      user: { role: 'admin' },
      body: { email: 'nobody@example.com', assemblies: '*' },
    } as unknown as Request
    await getRoute(routes, 'POST', GRANTS_PATH).handler(req, res)
    expect(res.status).toHaveBeenCalledWith(404)
  })

  it('rejects creating a duplicate grant', async () => {
    const findOne = jest
      .fn<() => Promise<unknown>>()
      .mockResolvedValueOnce({ email: 'a@example.com' }) // users.findOne
      .mockResolvedValueOnce({ email: 'a@example.com', assemblies: '*' }) // assemblyAccess.findOne
    const routes = buildUserAssemblyManagementRoutes(
      makeConnection({
        users: { findOne },
        assemblyAccess: { findOne },
      }),
    )
    const res = makeResponse()
    const req = {
      user: { role: 'admin' },
      body: { email: 'a@example.com', assemblies: '*' },
    } as unknown as Request
    await getRoute(routes, 'POST', GRANTS_PATH).handler(req, res)
    expect(res.status).toHaveBeenCalledWith(409)
  })

  it('creates a grant', async () => {
    const findOneUser = jest
      .fn<() => Promise<unknown>>()
      .mockResolvedValue({ email: 'a@example.com' })
    const findOneGrant = jest
      .fn<() => Promise<unknown>>()
      .mockResolvedValue(null)
    const insertOne = jest
      .fn<() => Promise<{ insertedId: string }>>()
      .mockResolvedValue({ insertedId: 'new-id' })
    const routes = buildUserAssemblyManagementRoutes(
      makeConnection({
        users: { findOne: findOneUser },
        assemblyAccess: { findOne: findOneGrant, insertOne },
      }),
    )
    const res = makeResponse()
    const req = {
      user: { role: 'admin' },
      body: { email: 'a@example.com', assemblies: ['assembly-1'] },
    } as unknown as Request
    await getRoute(routes, 'POST', GRANTS_PATH).handler(req, res)
    expect(insertOne).toHaveBeenCalledWith({
      email: 'a@example.com',
      assemblies: ['assembly-1'],
    })
    expect(res.status).toHaveBeenCalledWith(201)
  })

  it('rejects an invalid assemblies shape on PATCH', async () => {
    const routes = buildUserAssemblyManagementRoutes(makeConnection({}))
    const res = makeResponse()
    const req = {
      user: { role: 'admin' },
      body: { email: 'a@example.com', assemblies: 42 },
    } as unknown as Request
    await getRoute(routes, 'PATCH', GRANTS_PATH).handler(req, res)
    expect(res.status).toHaveBeenCalledWith(400)
  })

  it('returns 404 patching a grant that does not exist', async () => {
    const updateOne = jest
      .fn<() => Promise<{ matchedCount: number }>>()
      .mockResolvedValue({ matchedCount: 0 })
    const routes = buildUserAssemblyManagementRoutes(
      makeConnection({ assemblyAccess: { updateOne } }),
    )
    const res = makeResponse()
    const req = {
      user: { role: 'admin' },
      body: { email: 'nobody@example.com', assemblies: '*' },
    } as unknown as Request
    await getRoute(routes, 'PATCH', GRANTS_PATH).handler(req, res)
    expect(res.status).toHaveBeenCalledWith(404)
  })

  it('updates a grant', async () => {
    const updateOne = jest
      .fn<() => Promise<{ matchedCount: number }>>()
      .mockResolvedValue({ matchedCount: 1 })
    const routes = buildUserAssemblyManagementRoutes(
      makeConnection({ assemblyAccess: { updateOne } }),
    )
    const res = makeResponse()
    const req = {
      user: { role: 'admin' },
      body: { email: 'a@example.com', assemblies: '*' },
    } as unknown as Request
    await getRoute(routes, 'PATCH', GRANTS_PATH).handler(req, res)
    expect(updateOne).toHaveBeenCalledWith(
      { email: 'a@example.com' },
      { $set: { assemblies: '*' } },
    )
    expect(res.status).toHaveBeenCalledWith(204)
  })

  it('rejects deleting a grant without an email', async () => {
    const routes = buildUserAssemblyManagementRoutes(makeConnection({}))
    const res = makeResponse()
    const req = {
      user: { role: 'admin' },
      query: {},
    } as unknown as Request
    await getRoute(routes, 'DELETE', GRANTS_PATH).handler(req, res)
    expect(res.status).toHaveBeenCalledWith(400)
  })

  it('returns 404 revoking a grant that does not exist', async () => {
    const deleteOne = jest
      .fn<() => Promise<{ deletedCount: number }>>()
      .mockResolvedValue({ deletedCount: 0 })
    const routes = buildUserAssemblyManagementRoutes(
      makeConnection({ assemblyAccess: { deleteOne } }),
    )
    const res = makeResponse()
    const req = {
      user: { role: 'admin' },
      query: { email: 'nobody@example.com' },
    } as unknown as Request
    await getRoute(routes, 'DELETE', GRANTS_PATH).handler(req, res)
    expect(res.status).toHaveBeenCalledWith(404)
  })

  it('revokes a grant via query string', async () => {
    const deleteOne = jest
      .fn<() => Promise<{ deletedCount: number }>>()
      .mockResolvedValue({ deletedCount: 1 })
    const routes = buildUserAssemblyManagementRoutes(
      makeConnection({ assemblyAccess: { deleteOne } }),
    )
    const res = makeResponse()
    const req = {
      user: { role: 'admin' },
      query: { email: 'a@example.com' },
    } as unknown as Request
    await getRoute(routes, 'DELETE', GRANTS_PATH).handler(req, res)
    expect(deleteOne).toHaveBeenCalledWith({ email: 'a@example.com' })
    expect(res.status).toHaveBeenCalledWith(204)
  })

  it('busts the shared assembly-access cache after a write', async () => {
    const staleDocs = [{ email: 'stale@example.com', assemblies: '*' }]
    const freshDocs = [{ email: 'fresh@example.com', assemblies: ['a-1'] }]
    const toArray = jest
      .fn<() => Promise<unknown[]>>()
      .mockResolvedValueOnce(staleDocs)
      .mockResolvedValueOnce(freshDocs)
    const find = jest.fn().mockReturnValue({ toArray })
    const cacheConnection = makeConnection({ assemblyAccess: { find } })

    // Warm the module-level cache with the "stale" response.
    await expect(getAssemblyAccessMap(cacheConnection)).resolves.toEqual(
      new Map([['stale@example.com', '*']]),
    )

    const updateOne = jest
      .fn<() => Promise<{ matchedCount: number }>>()
      .mockResolvedValue({ matchedCount: 1 })
    const routes = buildUserAssemblyManagementRoutes(
      makeConnection({ assemblyAccess: { updateOne } }),
    )
    const res = makeResponse()
    const req = {
      user: { role: 'admin' },
      body: { email: 'a@example.com', assemblies: '*' },
    } as unknown as Request
    await getRoute(routes, 'PATCH', GRANTS_PATH).handler(req, res)

    // Re-querying the same cache now returns the fresh response rather than
    // the still-fresh-by-TTL stale one, proving the write busted the cache.
    await expect(getAssemblyAccessMap(cacheConnection)).resolves.toEqual(
      new Map([['fresh@example.com', ['a-1']]]),
    )
  })
})
