import { build } from 'esbuild';
await build({entryPoints:['src/app.jsx'],bundle:true,minify:true,format:'iife',target:['es2020'],outfile:'app.js',
  loader:{'.woff':'dataurl','.woff2':'dataurl','.otf':'dataurl'},legalComments:'none'});
console.log('Painel Zenith compilado.');
