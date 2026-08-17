# @apollo-annotation/jbrowse-plugin-apollo-user-assembly-management

A JBrowse 2 / Apollo plugin that lets Apollo admins grant existing users access
to specific assemblies.

## What it does

Adds the front- and backend logic and UI needed to grant users access to
specific assemblies. Users may also optionally be granted access to all
assemblies, including any new ones that are added. Admin users automatically get
access to all assemblies, so defining their access with this plugin does
nothing. This plugin only manages which assemblies a user can access. It does
not create users or change their roles.

## How to use it

In your Apollo server env file, add the URL of the server plugin to the
`PLUGIN_URLS` entry.

```dotenv
PLUGIN_URLS=https://cdn.jsdelivr.net/npm/@apollo-annotation/jbrowse-plugin-apollo-user-assembly-management/dist/server-plugin.mjs
```

Edit the JBrowse config of your Apollo installation to include the server
plugin:

```json
{
  "name": "ApolloUserAssemblyManagement",
  "url": "https://cdn.jsdelivr.net/npm/@apollo-annotation/jbrowse-plugin-apollo-user-assembly-management/dist/jbrowse-plugin-apollo-user-assembly-management.umd.production.min.js"
}
```

See [this guide](https://apollo.jbrowse.org/docs/multi-user/guides/jbrowse) for
how to edit your Apollo server's JBrowse config.

## Development

```sh
yarn install
yarn start       # watches + rebuilds the client, and serves it on :9001
```

Other useful scripts:

```sh
yarn build       # builds both the client bundle and the server bundle
yarn test        # runs the Jest suite
yarn test:ci     # runs the Jest suite with coverage
yarn lint        # ESLint
```

A pre-commit hook (Husky + lint-staged) runs formatting/linting on staged files.

## License

Apache-2.0
