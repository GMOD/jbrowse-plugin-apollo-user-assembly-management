import type { BaseInternetAccountModel } from '@jbrowse/core/pluggableElementTypes'
import type { UriLocation } from '@jbrowse/core/util'

/**
 * Duck-typed view of the `ApolloInternetAccount` MST model from
 * `jbrowse-plugin-apollo`. That package doesn't export its model types
 * publicly (no `main`/`types` field, no other workspace package consumes
 * it), so this plugin declares the small slice of its public members it
 * actually needs instead of depending on that package's internals.
 */
export interface ApolloInternetAccountLike extends BaseInternetAccountModel {
  readonly baseURL: string
  role?: 'none' | 'readOnly' | 'user' | 'admin'
  getUserId(): string | undefined
  getFetcher(
    loc?: UriLocation,
  ): (input: RequestInfo, init?: RequestInit) => Promise<Response>
}

export function isApolloInternetAccount(
  internetAccount: BaseInternetAccountModel,
): internetAccount is ApolloInternetAccountLike {
  return internetAccount.type === 'ApolloInternetAccount'
}
