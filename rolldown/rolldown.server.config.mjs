/** @type {import('rolldown').RolldownOptions} */
import fs from 'node:fs'
import path from 'node:path'

import nodeBuiltins from 'builtin-modules'
import { defineConfig } from 'rolldown'

import { omitUnresolved } from './util.mjs'

const appPath = fs.realpathSync(process.cwd())

export default defineConfig({
  input: path.join(appPath, 'src/server/index.ts'),
  platform: 'node',
  external: (id) => nodeBuiltins.includes(id.replace(/^node:/, '')),
  plugins: [omitUnresolved()],
  output: {
    file: path.join(appPath, 'dist', 'server-plugin.mjs'),
    format: 'esm',
    esModule: true,
    exports: 'named',
    codeSplitting: false,
  },
})
