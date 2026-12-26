import {lx} from './locale.mjs';
import {prepare} from './core.mjs'

// All identifiers and hash values here are invented. They never resolve to links.
export function sample(i) {
  const env = {minecraft:'1.20.1','fabric-loader':'0.15.1'}
  function version(versionId, files, dependencies = env) {
    return prepare({name:[lx("Fog Harbor","雾港日记"),lx("Distant Hills","远山手札"),lx("Beacon Workshop","灯塔工坊")][i], game:'minecraft',
      formatVersion:1,versionId,files,dependencies})
  }
  function mod(name, digit, id) {
    return {path:'mods/'+name+'.jar',hashes:{sha512:digit.repeat(128),sha1:digit.repeat(40)},
      downloads:id ? ['https://cdn.modrinth.com/data/'+id+'/versions/MockVer'+digit+'/sample.jar'] : [],
      fileSize:1024}
  }
  const lamp = mod('harbor-lamp-1.0','1','MockLamp')
  const river = mod('river-post','2','MockPost')
  const atlas = mod('mist-atlas-1.1','3','MockMaps')
  const upgraded = mod('mist-atlas-1.2','4','MockMaps')
  if (i === 0) return {
    a:version('1.0',[lamp,river,atlas,mod('paper-boat','5','MockBoat')]),
    b:version('1.1',[lamp,mod('river-mail','2','MockPost'),upgraded,mod('tide-clock','6','MockTide')]),
    local:[]}
  if (i === 1) return {
    a:version('2.0',[atlas,mod('peak','7','MockPeak')]),
    b:version('3.0',[upgraded,mod('peak','8','MockHill')],{minecraft:'1.21.1',neoforge:'21.1'}),
    local:[]}
  return {
    a:version('1.3',[lamp,mod('beacon-2','9')]),
    b:version('1.4',[lamp,mod('beacon-3','a')]),
    local:[{name:'my-notes.jar',sha512:'b'.repeat(128)},{name:'beacon-2.jar',sha512:'c'.repeat(128)},
      {name:'lamp-copy.jar',sha512:'1'.repeat(128)}]}
}
