import test from 'node:test'
import assert from 'node:assert/strict'
import {pack, entry} from './fixtures.mjs'
import * as app from '../src/core.mjs'
const normalize = (files, extra) => app.prepare(pack(files, extra))
const diff = (a,b) => app.compare(normalize(a), normalize(b)).rows
const old = entry('mods/blue-1.jar', 'BluePond','one')
const next = entry('mods/blue-2.jar', 'BluePond','two')
const single = (a,b) => {
  const rows = diff([a],[b])
  assert.equal(rows.length,1)
  return rows[0]
}

test('new filename plus new hashes is one update for a known project', () => {
  const row = single(old,next)
  assert.equal(row.kind,'update')
  assert.match(row.reason,/项目/)
  assert.match(row.reason,/散列/)
  assert.equal(row.old[0].id,'BluePond')
  assert.equal(row.new[0].path,'mods/blue-2.jar')
})
test('same path update still needs project + content evidence', () => {
  assert.equal(single(old,{...next,path:old.path}).kind,'update')
  assert.equal(single(old,entry(old.path,null,'new')).kind,'uncertain')
  assert.equal(single(old,{...next,hashes:{}}).kind,'uncertain')
  assert.equal(single(old,{...old,env:{server:'unsupported'}}).kind,'uncertain')
})
test('valid common hashes identify rename, unchanged and case-only change', () => {
  assert.equal(single(old, old).kind,'same')
  assert.equal(single(old,entry('mods/renamed.jar',null,'one')).kind,'rename')
  const copy = {...old,path:old.path.toUpperCase(),hashes:{sha1:old.hashes.sha1.toUpperCase()}}
  assert.equal(single(old,copy).kind,'rename')
})
test('hash and ID contradictions require manual review', () => {
  assert.equal(single(old,entry(old.path,'PinkWind','one')).kind,'uncertain')
  assert.equal(single(old,{...next,hashes:{...next.hashes,sha1:old.hashes.sha1}}).kind,'uncertain')
  assert.equal(single(old,{...next,downloads:[...old.downloads,...entry('x','OtherMod').downloads]}).kind,'uncertain')
  assert.equal(single(old,{...old,fileSize:999}).kind,'uncertain')
})
test('host lookalikes, credentials, paths and arbitrary metadata are not project evidence', () => {
  for (const base of ['http://cdn.modrinth.com','https://cdn.modrinth.com.fake.test','https://a@cdn.modrinth.com',
    'https://cdn.modrinth.com@other.test','https://cdn.modrinth.com/other/..','https://cdn.modrinth.com:8443']) {
    const fake = {...next,project_id:'BluePond',downloads:[next.downloads[0].replace('https://cdn.modrinth.com',base)]}
    assert.equal(single(old,fake).kind,'uncertain')
  }
})
test('version-like stems only raise a question when no identity is available', () => {
  assert.equal(single(entry('mods/sun-1.0.jar'),entry('mods/sun-2.0.jar')).kind,'uncertain')
})
test('one to many IDs, duplicate paths, duplicate hashes never force arbitrary pairs', () => {
  for (const other of [entry('data/c','BluePond'),entry(next.path,'OtherMod'),entry('other', null,'one')]) {
    const rows = diff([old],[next,other])
    assert.equal(rows.length,1)
    assert.equal(rows[0].kind,'uncertain')
    assert.equal(rows[0].new.length,2)
  }
})
test('snapshot-shaped synthetic upgrade retains all 49 old and 48 new JARs', () => {
  const files = Array.from({length:49},(_,i)=>entry('mods/item'+i+'-1.jar','MockId'+i))
  const newer = files.slice(0,48).map((f,i)=>i<24 ? entry('mods/item'+i+'-2.jar','MockId'+i) : f)
  const rows = diff(files,newer)
  assert.equal(rows.filter(r=>r.kind==='update').length,24)
  assert.equal(rows.filter(r=>r.kind==='same').length,24)
  assert.equal(rows.filter(r=>r.kind==='remove').length,1)
  assert.equal(rows.length,49)
})
test('list-only additions and removals include non-mod paths with reversible direction', () => {
  assert.equal(diff([], [old])[0].kind,'add')
  assert.equal(diff([entry('config/sky.txt')],[])[0].kind,'remove')
  assert.deepEqual(diff([],[]),[])
})
test('dependency union preserves unknown keys and distinguishes loader switch', () => {
  const result = app.compare(normalize([]),normalize([],{dependencies:{minecraft:'1.21',neoforge:'2',other:'a'}}))
  assert.deepEqual(result.env.map(x=>[x.key,x.old,x.new]),[
    ['minecraft','1.20.1','1.21'],['fabric-loader','0.15.0',null],['neoforge',null,'2'],['other',null,'a']])
})
test('reject broken structures, path tricks, control characters and excessive counts', () => {
  for(const extra of [{formatVersion:2},{game:'other'},{name:''},{versionId:2},{dependencies:null},
    {dependencies:{minecraft:2}},{files:{}},{files:[null]},{files:Array(10001).fill(old)}])
    assert.throws(()=>normalize([],extra),/清单/)
  for (const path of ['../x','C:/x','a/../b','\\abs','/abs','a//b','a\nb','a\u202eb',''])
    assert.throws(()=>normalize([{...old,path}]),/路径/)
})
test('malformed hashes carry no matching weight', () => {
  const bad = {sha1:'x',sha512:'y'.repeat(128)}
  assert.equal(single({...old,hashes:bad},{...old,hashes:bad}).kind,'uncertain')
})
test('personal clues exclude nested files and protect override and renamed JARs',async () => {
  const file = (path,s) => Object.assign(new File([s],path.split('/').at(-1)),{webkitRelativePath:path})
  const original = app.prepare(pack([old]),['mods/packed.jar'])
  const local = await app.scanFolder([file('mods/deep/a.jar','x'),file('mods/readme','x'),file('mods/renamed.jar','one'),
    file('mods/packed.jar','p'),file('mods/alone.jar','z'),file('mods/blue-1.jar','other'),file('mods/blue-2.jar','two')])
  const rows = app.inspectLocal(original,normalize([next]),local)
  assert.deepEqual(rows.map(x=>x.kind), ['listed','check','personal','check','listed'])
  assert.match(rows[0].reason,/旧版/)
  assert.match(rows[4].reason,/新版/)
  assert.match(rows[1].reason,/覆盖/)
  await assert.rejects(app.scanFolder([file('other/a.jar','one')]),/mods/)
  await assert.rejects(app.scanFolder([file('mods/no.txt','one')]),/JAR/)
})
test('local fallback avoids claiming a personal addition without a digest', () => {
  const rows = app.inspectLocal(normalize([]),normalize([]),[{name:'lost.jar',sha512:null}])
  assert.equal(rows[0].kind,'check')
})
test('local match with duplicate content cannot silently choose the last project',()=>{
  const copy = entry('mods/copy.jar','CopyMod','one')
  const [row] = app.inspectLocal(normalize([old,copy]),normalize([]),[{name:'a.jar',sha512:old.hashes.sha512}])
  assert.equal(row.kind,'check')
  assert.match(row.reason,/多个/)
})
test('an unmatched local JAR needs review if manifest fingerprints are missing',()=>{
  const [row] = app.inspectLocal(normalize([{...old,hashes:{}}]),normalize([]),[{name:'renamed.jar',sha512:old.hashes.sha512}])
  assert.equal(row.kind,'check')
})
test('skip oversize JARs and stop after cancellation',async()=>{
  const file = new File([new Uint8Array(32*1024*1024+1)],'wide.jar')
  Object.assign(file,{webkitRelativePath:'mods/wide.jar'})
  assert.deepEqual(await app.scanFolder([file]),[{name:'wide.jar',sha512:null}])
  assert.deepEqual(await app.scanFolder([file],()=>{},()=>true),[])
})
test('unexpected environment type cannot establish sameness',()=>{
  assert.equal(single(old,{...old,env:'optional'}).kind,'uncertain')
})
