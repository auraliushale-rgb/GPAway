const esbuild = require('esbuild')
require('./sync-legal-static.cjs')
require('./build-catalog.cjs')
require('./build-plugin.cjs')
esbuild.buildSync({
  entryPoints: ['assets/cloud-account-entry.js'], bundle: true, minify: true,
  format: 'iife', outfile: 'assets/cloud-account.js'
})
esbuild.buildSync({
  entryPoints: [require.resolve('sanitize-html')], bundle: true, platform: 'node',
  format: 'cjs', outfile: 'api/_lib/legal-sanitizer.cjs'
})
