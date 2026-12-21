import { createHash } from 'node:crypto'
import { crc32, deflateRawSync } from 'node:zlib'

export function entry(path, id, content = path) {
  const hash = name => createHash(name).update(content).digest('hex')
  return {path, hashes: {sha512: hash('sha512'), sha1: hash('sha1')},
    downloads: id ? ['https://cdn.modrinth.com/data/' + id + '/versions/Ab234Xyz/test.jar'] : [],
    fileSize: Buffer.byteLength(content)}
}

export function pack(files = [], other = {}) {
  return {formatVersion: 1, game: 'minecraft', name: '留白试验站', versionId: 'r1',
    files, dependencies: {minecraft:'1.20.1', 'fabric-loader':'0.15.0'}, ...other}
}

// Tiny ZIP writer for controlled fixtures. No archive is installed or executed.
export function zip(parts, comment = '') {
  const data = [], directory = []
  let offset = 0
  for (const {name = 'modrinth.index.json', value = JSON.stringify(pack()), method = 8,
    flags = 0, size, crc, local = name} of parts) {
    const source = Buffer.from(value)
    const bytes = method === 8 ? deflateRawSync(source) : source
    const header = Buffer.alloc(30)
    header.writeUInt32LE(0x04034b50)
    header.writeUInt16LE(20, 4)
    header.writeUInt16LE(flags, 6)
    header.writeUInt16LE(method, 8)
    header.writeUInt32LE(crc ?? crc32(source), 14)
    header.writeUInt32LE(bytes.length, 18)
    header.writeUInt32LE(size ?? source.length, 22)
    header.writeUInt16LE(Buffer.byteLength(local), 26)
    const record = Buffer.alloc(46)
    record.writeUInt32LE(0x02014b50)
    header.copy(record, 6, 4, 30)
    record.writeUInt16LE(Buffer.byteLength(name), 28)
    record.writeUInt32LE(offset, 42)
    directory.push(record, Buffer.from(name))
    const tail = Buffer.alloc(flags & 8 ? 16 : 0)
    if (tail.length) {
      tail.writeUInt32LE(0x08074b50)
      header.copy(tail, 4, 14, 26)
      header.fill(0, 14, 26)
    }
    data.push(header, Buffer.from(local), bytes, tail)
    offset += 30 + Buffer.byteLength(local) + bytes.length + tail.length
  }
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(parts.length, 8)
  end.writeUInt16LE(parts.length, 10)
  end.writeUInt32LE(Buffer.concat(directory).length, 12)
  end.writeUInt32LE(offset, 16)
  end.writeUInt16LE(Buffer.byteLength(comment), 20)
  return Buffer.concat([...data, ...directory, end, Buffer.from(comment)])
}
