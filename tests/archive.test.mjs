import test from 'node:test'
import assert from 'node:assert/strict'
import {zip, pack} from './fixtures.mjs'
import * as archive from '../src/archive.mjs'

const read = data => archive.readArchive(new Blob([data]))
for (const method of [0, 8]) test('read only root index, method '+method, async () => {
  const data = zip([{name:'overrides/mods/别名.jar', method:99}, {method, flags:8},
    {name:'other/modrinth.index.json', value:'wrong'}], '中文注释')
  const result = await read(data)
  assert.deepEqual(result.index, pack())
  assert.deepEqual(result.overrides, ['mods/别名.jar'])
})
test('accept large surrounding files without unpacking them', async () => {
  const data = zip([{name:'config/other', size:300000000, value:'x'}, {}])
  assert.deepEqual((await read(data)).index, pack())
})
for (const [what, data, error] of [
  ['not a ZIP', Buffer.from('foo'), /ZIP/],
  ['truncated', zip([{}]).subarray(0,-1), /ZIP/],
  ['nested only', zip([{name:'other/modrinth.index.json'}]), /根目录/],
  ['duplicates', zip([{},{}]), /重复/],
  ['inconsistent local name', zip([{local:'readme'}]), /不一致/],
  ['encrypted', zip([{flags:1}]), /加密/],
  ['unknown method', zip([{method:12}]), /压缩方式/],
  ['CRC', zip([{crc:0}]), /校验/],
  ['uncompressed limit', zip([{size:9000000}]), /8 MiB/],
  ['inflation beyond header', zip([{size:3, value:' '.repeat(1000000)}]), /长度/],
  ['stored size', zip([{size:20,method:0}]), /长度/],
  ['bad JSON', zip([{value:'{'}]), /JSON/],
  ['bad UTF8', zip([{value:Buffer.from([255])}]), /UTF-8/]
]) test('reject '+what, async () => assert.rejects(read(data), error))

test('reject invalid disk and ZIP64 markers and out-of-range directory', async () => {
  for (const n of [4, 8, 16]) {
    const data = zip([{}])
    data.writeUInt16LE(65535, data.length-22+n)
    await assert.rejects(read(data), /ZIP/)
  }
})
test('corrupt deflate data is a recoverable format error', async () => {
  const data = zip([{}])
  data[49] = 255
  await assert.rejects(read(data), /解压/)
})
test('compressed index cannot expand far beyond its tiny advertised size',async()=>{
  const packed = zip([{value:' '.repeat(6*1024*1024),size:1}])
  await assert.rejects(read(packed),/长度/)
})
test('data after the declared index must not overlap the directory',async()=>{
  const data = zip([{flags:8}])
  const directory = data.readUInt32LE(data.length-6)
  data.writeUInt32LE(100000,directory+20)
  await assert.rejects(read(data),/ZIP/)
})
test('reject local extra length extending beyond the directory',async()=>{
  const data = zip([{}])
  data.writeUInt16LE(65535,28)
  await assert.rejects(read(data),/ZIP/)
})
test('reject malformed entry flags rather than reading a patched-data index',async()=>{
  await assert.rejects(read(zip([{flags:32}])),/标志/)
})
test('support long ZIP comment and non-empty extra field',async()=>{
  const data = zip([{flags:2048}],'x'.repeat(65535))
  const start = data.readUInt32LE(data.length-65535-6)
  const extra = Buffer.from([0xfe,0xca,0,0])
  data.writeUInt16LE(extra.length,28)
  data.writeUInt32LE(start+extra.length,data.length-65535-6)
  const input = Buffer.concat([data.subarray(0,49),extra,data.subarray(49)])
  assert.deepEqual((await read(input)).index, pack())
})
