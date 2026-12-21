// Read just the central directory, root index and its local header. ZIP32 only.
const LIMIT = 8 * 1024 * 1024
const INDEX = 'modrinth.index.json'
const badZIP = 'ZIP 目录损坏或格式不支持。请重新下载完整的 .mrpack。'

async function section(file, start, length) {
  if (start < 0 || start + length > file.size) throw Error(badZIP)
  const buffer = await file.slice(start, start + length).arrayBuffer()
  const view = new DataView(buffer)
  return {bytes: new Uint8Array(buffer), u16: at => view.getUint16(at, true),
    u32: at => view.getUint32(at, true)}
}

function checksum(data) {
  let crc = -1
  for (const byte of data) {
    crc ^= byte
    for (let bit = 0; bit < 8; ++bit) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
  }
  return ~crc >>> 0
}

async function inflate(blob, size) {
  let decoder
  try { decoder = new DecompressionStream('deflate-raw') }
  catch { throw Error('浏览器无法解压此清单。请用新版 Edge 或 Chrome 打开网页。') }
  // Bound each input chunk before the decoder can queue expanded output.
  const compressed = new Uint8Array(await blob.arrayBuffer())
  let offset = 0
  const stream = new ReadableStream({
    pull(controller) {
      if (offset >= compressed.length) return controller.close()
      controller.enqueue(compressed.subarray(offset,offset+4096))
      offset += 4096
    }
  }).pipeThrough(decoder).getReader()
  const result = new Uint8Array(size)
  let used = 0
  while (true) {
    let chunk
    try { chunk = await stream.read() }
    catch { throw Error('清单解压失败。请重新下载整合包。') }
    if (chunk.done) break
    if (used + chunk.value.length > size) {
      stream.cancel().catch(() => {})
      throw Error('解压长度超过清单声明值。')
    }
    result.set(chunk.value, used)
    used += chunk.value.length
  }
  if (used !== size) throw Error('解压长度与清单声明不符。')
  return result
}

async function directory(file) {
  if (file.size > 2 ** 31) throw Error('单个整合包限 2 GiB。')
  const start = Math.max(0, file.size - 65557)
  const tail = await section(file, start, file.size - start)
  let at = tail.bytes.length - 22
  while (at >= 0 && !(tail.u32(at) === 0x06054b50 &&
    at + 22 + tail.u16(at + 20) === tail.bytes.length)) at--
  if (at < 0) throw Error(badZIP)
  const count = tail.u16(at + 10), length = tail.u32(at + 12), offset = tail.u32(at + 16)
  if (tail.u32(at + 4) || count !== tail.u16(at + 8) || count === 65535 ||
      offset + length !== start + at) throw Error('不支持分卷、ZIP64 或残缺的 ZIP 目录。')
  if (length > 2 * LIMIT || count > 30000) throw Error('ZIP 目录限 16 MiB、30,000 项。')
  const dir = await section(file, offset, length)
  const decode = new TextDecoder('utf-8', {ignoreBOM:true})
  const overrides = []
  let found, pos = 0
  for (let i = 0; i < count; ++i) {
    if (pos + 46 > length || dir.u32(pos) !== 0x02014b50 || dir.u16(pos + 34)) throw Error(badZIP)
    const end = pos + 46 + dir.u16(pos + 28)
    const next = end + dir.u16(pos + 30) + dir.u16(pos + 32)
    if (next > length) throw Error(badZIP)
    const name = decode.decode(dir.bytes.subarray(pos + 46, end))
    if (name === INDEX) {
      if (found) throw Error('根目录有重复的 modrinth.index.json。请换用原始包。')
      found = {flags:dir.u16(pos + 8), method:dir.u16(pos + 10), crc:dir.u32(pos + 16),
        compressed:dir.u32(pos + 20), size:dir.u32(pos + 24), header:dir.u32(pos + 42)}
    }
    const jar = /^(?:(?:server|client)-)?overrides\/(mods\/.+\.jar)$/i.exec(name)
    if (jar) overrides.push(jar[1])
    pos = next
  }
  if (pos !== length) throw Error(badZIP)
  if (!found) throw Error('根目录缺少 modrinth.index.json。请选 Modrinth 的 .mrpack 原包。')
  return {...found, offset, overrides}
}

export async function readArchive(file) {
  const {flags, method, crc, compressed, size, header, offset, overrides} = await directory(file)
  if (flags & 0x2041) throw Error('无法读取加密清单。请换用未加密的整合包。')
  if (flags & ~0x080e) throw Error('清单使用了不支持的 ZIP 标志。请换用普通压缩包。')
  if (method !== 0 && method !== 8) throw Error('清单压缩方式不支持。仅支持 stored 和 deflate。')
  if (size > LIMIT || compressed > LIMIT) throw Error('清单压缩前后均限 8 MiB。')
  if (method === 0 && compressed !== size) throw Error('清单存储长度不符合声明。')
  const h = await section(file, header, 30)
  const begin = header + 30 + h.u16(26) + h.u16(28)
  if (begin + compressed > offset || h.u32(0) !== 0x04034b50) throw Error(badZIP)
  if (h.u16(6) !== flags || h.u16(8) !== method || h.u16(26) !== INDEX.length ||
      (!(flags & 8) && (h.u32(14) !== crc || h.u32(18) !== compressed || h.u32(22) !== size)) ||
      new TextDecoder().decode((await section(file, header + 30, INDEX.length)).bytes) !== INDEX)
    throw Error('ZIP 目录与清单头不一致。请换用原始包。')
  const blob = file.slice(begin, begin + compressed)
  const bytes = method ? await inflate(blob, size) : new Uint8Array(await blob.arrayBuffer())
  if (checksum(bytes) !== crc) throw Error('清单校验失败。请重新下载整合包。')
  let source, index
  try { source = new TextDecoder('utf-8', {fatal:true}).decode(bytes) }
  catch { throw Error('清单需要 UTF-8 编码。') }
  try { index = JSON.parse(source) }
  catch { throw Error('清单 JSON 损坏。请重新下载或联系整合包作者。') }
  return {index, overrides}
}
