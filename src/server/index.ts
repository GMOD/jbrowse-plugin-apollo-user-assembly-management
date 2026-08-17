import {
  ApolloServerPlugin,
  type ApolloServerHookRegistrar,
  type PluginRoute,
  type PluginRouteProps,
} from '@apollo-annotation/common'

import { assemblyAccessHook } from './assemblyAccessHook.js'
import { buildUserAssemblyManagementRoutes } from './routes/userAssemblyManagementRoutes.js'

export default class ApolloUserAssemblyManagementServerPlugin extends ApolloServerPlugin {
  name = 'ApolloUserAssemblyManagementPlugin'

  install(registrar: ApolloServerHookRegistrar) {
    registrar.registerHook(
      'Apollo-RegisterRoutes',
      (routes: PluginRoute[], { connection }: PluginRouteProps) => {
        routes.push(...buildUserAssemblyManagementRoutes(connection))
        return routes
      },
    )
    registrar.registerHook('Apollo-AssemblyAccess', assemblyAccessHook)
  }
}
