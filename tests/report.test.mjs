import test from 'node:test'
import assert from 'node:assert/strict'
import * as examples from '../src/samples.mjs'
import * as reports from '../src/report.mjs'
import {prepare,compare,inspectLocal} from '../src/core.mjs'
import {pack,entry} from './fixtures.mjs'

for (const [i,kinds,changes,local] of [
  [0,['update','rename','add','remove','same'],0,[]],
  [1,['uncertain','update'],3,[]],
  [2,['uncertain','same'],0,['personal','check','listed']]
]) test('sample '+(i+1)+' exposes a reproducible comparison',()=>{
  const x = examples.sample(i)
  const analysis = compare(x.a,x.b)
  assert.deepEqual(analysis.rows.map(r=>r.kind),kinds)
  assert.equal(analysis.env.filter(y=>y.old!==y.new).length,changes)
  assert.deepEqual(inspectLocal(x.a,x.b,x.local).map(r=>r.kind),local)
  const report = reports.report(x.a,x.b,x.local,true)
  assert.match(report,/虚构/)
  if(i===2) assert.match(report,/可能另加/)
})

test('text export includes both versions, full evidence and warnings without raw URLs',()=>{
  const f = entry('mods/before.jar','ClearSky','test')
  f.downloads[0] += '?secret=private'
  const g = entry('mods/after.jar','ClearSky','new')
  const text = reports.report(prepare(pack([f])),prepare(pack([g],{versionId:'r2'}),['mods/extra.jar']),[],false)
  for(const token of ['r1','r2','更新','ClearSky','mods/before.jar','mods/after.jar',f.hashes.sha512,g.hashes.sha1,
    '覆盖','1.20.1','Fabric','备份','移除']) assert.ok(text.includes(token),token)
  assert.doesNotMatch(text,/虚构|https|private|secret/)
})
test('export preserves every candidate in an ambiguous group and missing game state',()=>{
  const files = [entry('a','Multi'),entry('b','Multi')]
  const p = prepare(pack(files,{dependencies:{}}))
  const text = reports.report(p,p,[],false)
  assert.match(text,/不确定/)
  assert.match(text,/未声明/)
  for (const f of files) assert.equal(text.split(f.hashes.sha512).length,3)
})
