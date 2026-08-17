import type { AssemblyGrant, PluginRoute } from '@apollo-annotation/common'
import type { JWTPayload } from '@apollo-annotation/shared'
import type { Request, Response } from 'express'
import type { Connection } from 'mongoose'

import {
  ASSEMBLY_ACCESS_COLLECTION,
  invalidateAssemblyAccessCache,
} from '../assemblyAccessCache.js'

/** Prefixed with the plugin's own name, per the `Apollo-RegisterRoutes` convention. */
const USERS_PATH = '/apollo-user-assembly-management/users'
const GRANTS_PATH = '/apollo-user-assembly-management/grants'

interface UpsertGrantBody {
  email?: string
  assemblies?: unknown
}

interface DeleteGrantBody {
  email?: string
}

// `Request` has no `user` property without `@types/passport`'s global Express
// namespace augmentation (which this package, decoupled from
// apollo-collaboration-server's type environment, doesn't pull in) — it's
// populated at runtime by the server's JwtAuthGuard, so widen the type locally.
function requireAdmin(
  req: Request & { user?: JWTPayload },
  res: Response,
): JWTPayload | undefined {
  const { user } = req
  if (user?.role !== 'admin') {
    res.status(403).end()
    return undefined
  }
  return user
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 11_000
  )
}

function isValidAssemblyGrant(value: unknown): value is AssemblyGrant {
  return (
    value === '*' ||
    (Array.isArray(value) && value.every((v) => typeof v === 'string'))
  )
}

/**
 * Admin-only: lists real users (read-only, never written to) and manages this
 * plugin's own `assemblyAccess` grants collection, which the
 * `Apollo-AssemblyAccess` hook (see `../assemblyAccessHook.ts`) reads from to
 * decide which assemblies each user may reach. Operates on both collections
 * directly with the native driver rather than compiling Mongoose models,
 * mirroring the convention used elsewhere for the shared `users` collection.
 */
export function buildUserAssemblyManagementRoutes(
  connection: Connection,
): PluginRoute[] {
  const users = () => connection.collection('users')
  const grants = () => connection.collection(ASSEMBLY_ACCESS_COLLECTION)

  // Best-effort, fire-and-forget: closes the race window where two concurrent
  // POSTs could otherwise both pass their "no existing grant" check before
  // either insert completes. Not awaited since route registration itself must
  // stay synchronous.
  grants()
    .createIndex({ email: 1 }, { unique: true })
    .catch((error: unknown) => {
      console.error(
        'Failed to create unique index on assemblyAccess.email',
        error,
      )
    })

  return [
    {
      method: 'GET',
      path: USERS_PATH,
      handler: async (req, res) => {
        if (!requireAdmin(req, res)) {
          return
        }
        const allUsers = await users().find().toArray()
        res.json(allUsers)
      },
    },
    {
      method: 'GET',
      path: GRANTS_PATH,
      handler: async (req, res) => {
        if (!requireAdmin(req, res)) {
          return
        }
        const allGrants = await grants().find().toArray()
        res.json(allGrants)
      },
    },
    {
      method: 'POST',
      path: GRANTS_PATH,
      handler: async (req, res) => {
        if (!requireAdmin(req, res)) {
          return
        }
        const { email, assemblies } = req.body as UpsertGrantBody
        if (!email) {
          res.status(400).json({ message: 'email is required' })
          return
        }
        if (!isValidAssemblyGrant(assemblies)) {
          res.status(400).json({
            message:
              'assemblies must be "*" or an array of assembly id strings',
          })
          return
        }
        // Granting access to a user who hasn't been approved (role "none") or
        // is read-only is intentionally allowed: the grant simply has no
        // effect until their role permits them to use it.
        const existingUser = await users().findOne({ email })
        if (!existingUser) {
          res.status(404).json({ message: `No user with email "${email}"` })
          return
        }
        const existingGrant = await grants().findOne({ email })
        if (existingGrant) {
          res.status(409).json({
            message: `A grant already exists for "${email}"; use PATCH to modify it`,
          })
          return
        }
        const newGrant = { email, assemblies }
        try {
          const result = await grants().insertOne(newGrant)
          invalidateAssemblyAccessCache()
          res.status(201).json({ _id: result.insertedId, ...newGrant })
        } catch (error) {
          if (isDuplicateKeyError(error)) {
            res.status(409).json({
              message: `A grant already exists for "${email}"; use PATCH to modify it`,
            })
            return
          }
          throw error
        }
      },
    },
    {
      method: 'PATCH',
      path: GRANTS_PATH,
      handler: async (req, res) => {
        if (!requireAdmin(req, res)) {
          return
        }
        const { email, assemblies } = req.body as UpsertGrantBody
        if (!email) {
          res.status(400).json({ message: 'email is required' })
          return
        }
        if (!isValidAssemblyGrant(assemblies)) {
          res.status(400).json({
            message:
              'assemblies must be "*" or an array of assembly id strings',
          })
          return
        }
        const result = await grants().updateOne(
          { email },
          { $set: { assemblies } },
        )
        if (result.matchedCount === 0) {
          res.status(404).json({ message: `No grant exists for "${email}"` })
          return
        }
        invalidateAssemblyAccessCache()
        res.status(204).end()
      },
    },
    {
      method: 'DELETE',
      path: GRANTS_PATH,
      handler: async (req, res) => {
        if (!requireAdmin(req, res)) {
          return
        }
        const email =
          (req.body as DeleteGrantBody | undefined)?.email ??
          (req.query.email as string | undefined)
        if (!email) {
          res.status(400).json({ message: 'email is required' })
          return
        }
        const result = await grants().deleteOne({ email })
        if (result.deletedCount === 0) {
          res.status(404).json({ message: `No grant exists for "${email}"` })
          return
        }
        invalidateAssemblyAccessCache()
        res.status(204).end()
      },
    },
  ]
}
