import type { BaseInternetAccountModel } from '@jbrowse/core/pluggableElementTypes'
import type PluginManager from '@jbrowse/core/PluginManager'
import Plugin from '@jbrowse/core/Plugin'
import { isAbstractMenuManager } from '@jbrowse/core/util'
import { autorun } from 'mobx'

import { addAssemblyGrantsAdminMenu } from './menus/topLevelMenuAdmin'
import { isApolloInternetAccount } from './types'

export default class ApolloUserAssemblyManagementPlugin extends Plugin {
  name = 'ApolloUserAssemblyManagementPlugin'

  configure(pluginManager: PluginManager) {
    const { rootModel } = pluginManager
    if (!isAbstractMenuManager(rootModel)) {
      return
    }
    // Admin role is only known once the JWT is decoded, asynchronously,
    // after login — so wait for it instead of registering unconditionally.
    autorun((reaction) => {
      const { internetAccounts } = rootModel as unknown as {
        internetAccounts: BaseInternetAccountModel[]
      }
      const hasAdminAccount = internetAccounts
        .filter((ia) => isApolloInternetAccount(ia))
        .some((internetAccount) => internetAccount.role === 'admin')
      if (hasAdminAccount) {
        reaction.dispose()
        addAssemblyGrantsAdminMenu(rootModel)
      }
    })
  }
}
