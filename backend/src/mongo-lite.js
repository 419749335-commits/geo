// mongo-lite —— 零依赖的极简 MongoDB 驱动
// 仅用 Node 内置 net 模块，直接走 MongoDB 线协议（OP_MSG / opcode 2013），
// 实现本项目所需的极少量操作。无需联网安装 npm 包即可对接本机 MongoDB 实例。
//
// 设计目标：
//  - 暴露与官方 mongodb 驱动「集合接口」一致的子集（find/findOne/insertOne/insertMany
//    /updateOne/findOneAndUpdate/deleteOne/deleteMany/countDocuments），
//    这样 db.js 写一份代码即可在「官方驱动」与「本零依赖驱动」间无缝切换。
//  - 仅在本地开发/演示场景使用；生产环境建议安装官方 mongodb 包（见 db.js 顶部说明）。
import net from 'net'

// ---------- BSON 编码 ----------
function int32Buf(n) {
  const b = Buffer.alloc(4)
  b.writeInt32LE(n, 0)
  return b
}
function int64Buf(n) {
  const b = Buffer.alloc(8)
  b.writeBigInt64LE(BigInt(n), 0)
  return b
}
function cstringBuf(s) {
  return Buffer.concat([Buffer.from(s, 'utf8'), Buffer.from([0])])
}

function encodeValue(v) {
  if (v === null || v === undefined) {
    return { type: 0x0a, buf: Buffer.alloc(0) }
  }
  if (typeof v === 'bigint') {
    return { type: 0x12, buf: int64Buf(v) }
  }
  if (typeof v === 'string') {
    const s = Buffer.from(v, 'utf8')
    const len = Buffer.alloc(4)
    len.writeInt32LE(s.length + 1, 0)
    return { type: 0x02, buf: Buffer.concat([len, s, Buffer.from([0])]) }
  }
  if (typeof v === 'number') {
    const b = Buffer.alloc(8)
    b.writeDoubleLE(v, 0)
    return { type: 0x01, buf: b }
  }
  if (typeof v === 'boolean') {
    return { type: 0x08, buf: Buffer.from([v ? 1 : 0]) }
  }
  if (Buffer.isBuffer(v)) {
    const len = Buffer.alloc(4)
    len.writeInt32LE(v.length, 0)
    return { type: 0x05, buf: Buffer.concat([len, Buffer.from([0]), v]) }
  }
  if (v instanceof Date) {
    const b = Buffer.alloc(8)
    b.writeBigInt64LE(BigInt(v.getTime()), 0)
    return { type: 0x09, buf: b }
  }
  if (Array.isArray(v)) {
    const obj = {}
    v.forEach((item, i) => {
      obj[String(i)] = item
    })
    return { type: 0x04, buf: encodeDocument(obj) }
  }
  if (typeof v === 'object') {
    return { type: 0x03, buf: encodeDocument(v) }
  }
  return { type: 0x0a, buf: Buffer.alloc(0) }
}

function encodeDocument(obj) {
  const parts = []
  for (const [k, val] of Object.entries(obj)) {
    const ev = encodeValue(val)
    parts.push(Buffer.from([ev.type]), cstringBuf(k), ev.buf)
  }
  const body = Buffer.concat(parts)
  const total = 4 + body.length + 1
  const out = Buffer.alloc(total)
  out.writeInt32LE(total, 0)
  body.copy(out, 4)
  out.writeUInt8(0, total - 1)
  return out
}

// ---------- BSON 解码 ----------
function readCString(buf, pos) {
  let end = pos
  while (buf[end] !== 0) end++
  return { str: buf.toString('utf8', pos, end), nextPos: end + 1 }
}

function decodeValue(type, buf, pos) {
  switch (type) {
    case 0x01: // double
      return { value: buf.readDoubleLE(pos), nextPos: pos + 8 }
    case 0x02: {
      // string: int32 length (含结尾 0)，再 length-1 字节 utf8
      const len = buf.readInt32LE(pos)
      return { value: buf.toString('utf8', pos + 4, pos + 4 + len - 1), nextPos: pos + 4 + len }
    }
    case 0x03: // document
      return decodeDocument(buf, pos)
    case 0x04: {
      // array -> 转为 JS 数组
      const { value, nextPos } = decodeDocument(buf, pos)
      const arr = []
      for (let i = 0; value[String(i)] !== undefined; i++) arr.push(value[String(i)])
      return { value: arr, nextPos }
    }
    case 0x05: {
      const len = buf.readInt32LE(pos)
      return { value: buf.subarray(pos + 5, pos + 5 + len), nextPos: pos + 5 + len }
    }
    case 0x07: // ObjectId —— 跳过（我们无需用其构造 id）
      return { value: undefined, nextPos: pos + 12, skip: true }
    case 0x08:
      return { value: buf.readUInt8(pos) !== 0, nextPos: pos + 1 }
    case 0x0a: // null
      return { value: null, nextPos: pos }
    case 0x09: {
      const ms = buf.readBigInt64LE(pos)
      return { value: new Date(Number(ms)), nextPos: pos + 8 }
    }
    case 0x10: // int32
      return { value: buf.readInt32LE(pos), nextPos: pos + 4 }
    case 0x12: // int64
      return { value: Number(buf.readBigInt64LE(pos)), nextPos: pos + 8 }
    case 0x11: // decimal128
      return { value: null, nextPos: pos + 16, skip: true }
    case 0x13: // timestamp
      return { value: null, nextPos: pos + 8, skip: true }
    case 0x06: // undefined
    case 0xfe: // MinKey
    case 0xff: // MaxKey
      return { value: null, nextPos: pos, skip: true }
    case 0x0b: {
      const a = readCString(buf, pos)
      const b = readCString(buf, a.nextPos)
      return { value: null, nextPos: b.nextPos, skip: true }
    }
    case 0x0d: // code
    case 0x0e: {
      // symbol
      const len = buf.readInt32LE(pos)
      return { value: null, nextPos: pos + 4 + len, skip: true }
    }
    case 0x0f: {
      const len = buf.readInt32LE(pos)
      return { value: null, nextPos: pos + len, skip: true }
    }
    default:
      return { value: null, nextPos: pos, skip: true }
  }
}

function decodeDocument(buf, offset) {
  const docLen = buf.readInt32LE(offset)
  const end = offset + docLen
  let pos = offset + 4
  const obj = {}
  while (pos < end - 1) {
    const type = buf.readUInt8(pos)
    pos++
    const key = readCString(buf, pos)
    pos = key.nextPos
    const r = decodeValue(type, buf, pos)
    pos = r.nextPos
    if (!r.skip) obj[key.str] = r.value
  }
  return { value: obj, nextPos: end }
}

function parseMsgReply(buf) {
  // OP_MSG: flagBits(4) + sections...；我们只用 kind 0 文档
  let pos = 20 // 16 头 + 4 flagBits
  let responseDoc = null
  while (pos < buf.length) {
    const kind = buf.readUInt8(pos)
    pos++
    if (kind === 0) {
      const { value, nextOffset } = decodeDocument(buf, pos)
      responseDoc = value
      pos = nextOffset
    } else {
      break // 不使用 kind 1 序列，遇到即停止
    }
  }
  return responseDoc
}

// ---------- 连接解析 ----------
function parseUri(uri) {
  let s = uri.replace(/^mongodb(\+srv)?:\/\//, '')
  s = s.split('/')[0] // 去掉 /dbname
  const [host, port] = s.split(':')
  return [host || '127.0.0.1', port ? Number(port) : 27017]
}

// ---------- 驱动主体 ----------
export function createLiteDb(uri, dbName) {
  const [host, port] = parseUri(uri)
  let sock = null
  let buf = Buffer.alloc(0)
  const pending = new Map()
  let reqId = 0

  function onData(chunk) {
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk
    while (buf.length >= 16) {
      const msgLen = buf.readInt32LE(0)
      if (buf.length < msgLen) break
      const msg = buf.subarray(0, msgLen)
      buf = buf.subarray(msgLen)
      const responseTo = msg.readInt32LE(8)
      const p = pending.get(responseTo)
      if (p) {
        pending.delete(responseTo)
        p.resolve(msg)
      }
    }
  }

  function send(opCode, body) {
    const id = ++reqId
    const header = Buffer.alloc(16)
    header.writeInt32LE(16 + body.length, 0)
    header.writeInt32LE(id, 4)
    header.writeInt32LE(0, 8)
    header.writeInt32LE(opCode, 12)
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject })
      sock.write(Buffer.concat([header, body]))
    })
  }

  async function msg(command) {
    const body = Buffer.concat([int32Buf(0), Buffer.from([0x00]), encodeDocument(command)])
    const raw = await send(2013, body) // OP_MSG
    const doc = parseMsgReply(raw)
    if (!doc || doc.ok === 0) {
      throw new Error('Mongo error: ' + JSON.stringify(doc && doc.errmsg ? doc.errmsg : doc))
    }
    return doc
  }

  async function find(coll, filter = {}) {
    const docs = []
    const r0 = await msg({ find: coll, $db: dbName, filter, batchSize: 10000 })
    let cursor = r0.cursor
    docs.push(...(cursor.firstBatch || []))
    let id = cursor.id
    while (id && id !== 0) {
      cursor = (await msg({ getMore: BigInt(id), collection: coll, $db: dbName })).cursor
      docs.push(...(cursor.nextBatch || []))
      id = cursor.id
    }
    return docs
  }

  const api = {
    connect() {
      return new Promise((resolve, reject) => {
        sock = net.createConnection({ host, port })
        sock.on('connect', () => resolve())
        sock.on('error', (err) => {
          for (const p of pending.values()) p.reject(err)
          pending.clear()
          reject(err)
        })
        sock.on('close', () => {
          for (const p of pending.values()) p.reject(new Error('mongo connection closed'))
          pending.clear()
        })
        sock.on('data', onData)
      })
    },
    collection(name) {
      return {
        // 与官方驱动一致：find() 同步返回游标，toArray() 为异步
        find(filter = {}) {
          return {
            toArray: async () => find(name, filter)
          }
        },
        async findOne(filter = {}) {
          const d = await find(name, filter)
          return d[0] || null
        },
        async insertOne(doc) {
          const r = await msg({ insert: name, $db: dbName, documents: [doc] })
          return { insertedId: doc._id ?? null, n: r.n }
        },
        async insertMany(docs) {
          if (!docs.length) return { insertedIds: [] }
          const r = await msg({ insert: name, $db: dbName, documents: docs })
          return { insertedIds: docs.map((d) => d._id), n: r.n }
        },
        async updateOne(filter, update) {
          const r = await msg({
            update: name,
            $db: dbName,
            updates: [{ q: filter, u: update, multi: false, upsert: false }]
          })
          return { matchedCount: r.n || 0, modifiedCount: r.n || 0 }
        },
        async findOneAndUpdate(filter, update) {
          await api.collection(name).updateOne(filter, update)
          const value = await api.collection(name).findOne(filter)
          return value
        },
        async deleteOne(filter) {
          const r = await msg({ delete: name, $db: dbName, deletes: [{ q: filter, limit: 1 }] })
          return { deletedCount: r.n || 0 }
        },
        async deleteMany(filter = {}) {
          const r = await msg({ delete: name, $db: dbName, deletes: [{ q: filter, limit: 0 }] })
          return { deletedCount: r.n || 0 }
        },
        async countDocuments(filter = {}) {
          return (await find(name, filter)).length
        }
      }
    },
    close() {
      if (sock) sock.destroy()
    }
  }
  return api
}

export default createLiteDb
