import type { AssemblyGrant } from '@apollo-annotation/common'
import type { Connection } from 'mongoose'

/** Collection name matches the one used in the `assembly-access.md` docs example. */
export const ASSEMBLY_ACCESS_COLLECTION = 'assemblyAccess'

/**
 * How long a built access map is reused before being rebuilt from Mongo.
 * `Apollo-AssemblyAccess` is evaluated on every request, so answering it by
 * querying the database unconditionally would mean one query per request;
 * this mirrors the TTL cache `AssemblyAccessService` itself uses for its
 * name→id map. The admin routes also proactively invalidate this cache on
 * every write, so the TTL mainly matters as a safety net (e.g. a write
 * landing on a different server process than the one evaluating the hook).
 */
const TTL_MS = 5000

interface AssemblyAccessDocument {
  email: string
  assemblies: AssemblyGrant
}

let cached: { map: Map<string, AssemblyGrant>; loadedAt: number } | undefined
let pending: Promise<Map<string, AssemblyGrant>> | undefined

async function buildAssemblyAccessMap(
  connection: Connection,
): Promise<Map<string, AssemblyGrant>> {
  const docs = await connection
    .collection<AssemblyAccessDocument>(ASSEMBLY_ACCESS_COLLECTION)
    .find()
    .toArray()
  return new Map(docs.map((doc) => [doc.email, doc.assemblies]))
}

export async function getAssemblyAccessMap(
  connection: Connection,
): Promise<Map<string, AssemblyGrant>> {
  if (cached && Date.now() - cached.loadedAt < TTL_MS) {
    return cached.map
  }
  pending ??= buildAssemblyAccessMap(connection)
  try {
    const map = await pending
    cached = { map, loadedAt: Date.now() }
    return map
  } finally {
    pending = undefined
  }
}

/** Called by the admin routes after every write, so edits take effect immediately. */
export function invalidateAssemblyAccessCache(): void {
  cached = undefined
  pending = undefined
}
