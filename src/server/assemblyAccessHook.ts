import type {
  AssemblyAccess,
  AssemblyAccessProps,
} from '@apollo-annotation/common'

import { getAssemblyAccessMap } from './assemblyAccessCache.js'

/**
 * Answers the `Apollo-AssemblyAccess` extension point from the `assemblyAccess`
 * collection this plugin's admin routes manage. Once registered, a user this
 * collection does not mention has access to no assemblies at all — admins are
 * exempt from that via a safety net in the core `AssemblyAccessService`.
 */
export function assemblyAccessHook(
  _extendee: undefined,
  { connection }: AssemblyAccessProps,
): Promise<AssemblyAccess> {
  return getAssemblyAccessMap(connection)
}
