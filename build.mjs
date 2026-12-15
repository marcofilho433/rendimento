import { build } from 'esbuild';
await build({
  entryPoints: ['src/tables.jsx'],
  bundle: true, minify: true, format: 'iife', target: ['es2020'],
  outfile: 'tables.js',
  loader: { '.woff': 'dataurl', '.woff2': 'dataurl', '.otf': 'dataurl' },
  legalComments: 'none'
});
