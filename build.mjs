import addFinder from './workspace.cjs';
import {readFileSync, writeFileSync} from 'node:fs'
const read = path => readFileSync(new URL(path,import.meta.url),'utf8').replace(/\r\n/g,'\n')
const icon = read('icon.svg').trim()
const js = ['locale','archive','core','samples','report','ui'].map(name=>
  read('src/'+name+'.mjs').replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
if (/<\/script/i.test(js)) throw Error('Script contains closing tag')
const values = {version:JSON.parse(read('package.json')).version,
  favicon:'data:image/svg+xml;base64,'+Buffer.from(icon).toString('base64'),
  icon,script:js,style:read('src/style.css'),license:read('LICENSE').trim()}
let out= read('src/page.html').replace(/@@([a-z]+)@@/g,(_,k)=>{
  if (!Object.hasOwn(values,k)) throw Error('Unknown placeholder '+k)
  return values[k]
})
const target = 'LXPackParallax.html'
out = addFinder(out);
if (process.argv.includes('--check')) {
  if (read(target)!==out) throw Error('Run node build.mjs to refresh the offline file')
} else writeFileSync(new URL(target,import.meta.url),out)
console.log(target,values.version,Buffer.byteLength(out),'bytes')
