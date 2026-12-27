import { type AnyTagFree, traverse } from '@genshin-optimizer/pando/engine'
import {
  allDiscSetKeys,
  allDiscSlotKeys,
  type DiscSetKey,
} from '@genshin-optimizer/zzz/consts'
import {
  candidateConfig,
  type OptimizeRequest,
  readStats,
  wengineGroups,
} from '../request'

// The JS side only encodes (Search, first-slot groups, SetRules?) and decodes (Progress, Build[]).
// Postcard uses unsigned varints for lengths/indices and little-endian f64
// for every stat, constant, minimum and score, including infinities.
class Writer {
  view = new DataView(new ArrayBuffer(4096))
  offset = 0

  ensure(size: number) {
    if (this.offset + size <= this.view.byteLength) return
    const next = new ArrayBuffer(this.view.byteLength * 2)
    new Uint8Array(next).set(new Uint8Array(this.view.buffer))
    this.view = new DataView(next)
  }

  uint(n: number) {
    this.ensure(5)
    while (n >= 128) {
      this.view.setUint8(this.offset++, n | 128)
      n >>>= 7
    }
    this.view.setUint8(this.offset++, n)
  }

  float(n: number) {
    this.ensure(8)
    this.view.setFloat64(this.offset, n, true)
    this.offset += 8
  }
}

// Variant order in wasm/src/graph.rs.
const operations = {
  const: 0,
  read: 1,
  min: 2,
  sum: 3,
  prod: 4,
  max: 5,
  sumfrac: 6,
  thres: 7,
  match: 8,
  subscript: 9,
  lookup: 10,
  text: 11,
  undefined: 12,
}

export function encode(request: OptimizeRequest) {
  if (
    !Number.isSafeInteger(request.numWorkers) ||
    request.numWorkers < 1 ||
    request.numWorkers > 0x7fff_ffff
  )
    throw new RangeError('Worker count must be a positive 32-bit integer')
  const { nodes, minimum, topN, candidates } = candidateConfig(
    request,
    () => {}
  )
  const keys = [...readStats(nodes)]
  const out = new Writer()
  out.uint(candidates.length)
  for (const slot of candidates) {
    out.uint(slot.length)
    for (const candidate of slot) {
      out.uint(keys.length)
      for (const key of keys) out.float(candidate[key] ?? 0)
    }
  }
  const ids = new Map<AnyTagFree, number>()
  traverse(nodes, (node, visit) => {
    node.x.forEach(visit)
    node.br.forEach(visit)
    ids.set(node, ids.size)
  })
  const refs = (nodes: AnyTagFree[]) => {
    out.uint(nodes.length)
    for (const node of nodes) out.uint(ids.get(node)!)
  }
  // Strings survive detach in selectors and table cells. Keep them distinct
  // from numbers, including an out-of-range subscript's undefined value.
  const strings = new Map([['undefined', 0]])
  function literal(value: number | string | undefined, cell: boolean) {
    if (typeof value === 'number') {
      out.uint(cell ? 0 : operations.const)
      out.float(value)
    } else if (typeof value === 'string') {
      out.uint(cell ? 1 : operations.text)
      out.uint(intern(value))
    } else out.uint(cell ? 2 : operations.undefined)
  }
  function intern(key: string) {
    if (!strings.has(key)) strings.set(key, strings.size)
    return strings.get(key)!
  }
  out.uint(ids.size)
  for (const node of ids.keys()) {
    switch (node.op) {
      case 'const':
        literal(node.ex, false)
        break
      case 'subscript':
        out.uint(operations.subscript)
        out.uint(ids.get(node.br[0])!)
        out.uint(node.ex.length)
        for (const cell of node.ex) literal(cell, true)
        break
      case 'lookup': {
        out.uint(operations.lookup)
        refs([...node.br, ...node.x])
        const names = Object.keys(node.ex).sort(
          (a, b) => node.ex[a] - node.ex[b]
        )
        out.uint(names.length)
        for (const name of names) out.uint(intern(name))
        break
      }
      case 'read':
        out.uint(operations.read)
        out.uint(keys.indexOf(node.tag['q']!))
        break
      case 'sum':
      case 'prod':
      case 'max':
      case 'min':
        out.uint(operations[node.op])
        refs(node.x)
        break
      case 'sumfrac':
      case 'thres':
      case 'match':
        out.uint(operations[node.op])
        for (const arg of node.br) out.uint(ids.get(arg)!)
        for (const arg of node.x) out.uint(ids.get(arg)!)
        break
      default:
        throw new Error(`Unsupported Rust WASM operation: ${node.op}`)
    }
  }
  refs(nodes)
  out.uint(minimum.length)
  for (const value of minimum) out.float(value)
  out.uint(topN)
  const sets = allDiscSetKeys
    .map((key) => keys.indexOf(key))
    .filter((i) => i >= 0)
  out.uint(sets.length)
  for (const key of sets) out.uint(key)
  const groups = wengineGroups(request.wengines)
  out.uint(request.wengines.length > 1 ? groups.length : 0)
  if (request.wengines.length > 1)
    for (const ranks of groups) {
      out.uint(ranks.length)
      for (const rank of ranks) out.uint(rank)
    }
  const grouped = !request.allowRainbow || !!request.setFilter4.length
  out.uint(Number(grouped))
  if (grouped) {
    const setIds = (sets: DiscSetKey[]) => {
      out.uint(sets.length)
      for (const set of sets) out.uint(allDiscSetKeys.indexOf(set))
    }
    out.uint(allDiscSlotKeys.length)
    for (const slot of allDiscSlotKeys)
      setIds(request.discsBySlot[slot].map((disc) => disc.setKey))
    setIds(request.setFilter4)
    setIds(request.setFilter2)
    out.uint(Number(request.allowRainbow))
  }
  return {
    bytes: new Uint8Array(out.view.buffer, 0, out.offset),
    names: candidates.map((slot) => slot.map((c) => c.id)),
  }
}

export function decode(bytes: Uint8Array, names: string[][]) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let offset = 0
  function uint() {
    // Combination counts can exceed 32 bits.
    let value = 0
    for (let scale = 1; ; scale *= 128) {
      const byte = view.getUint8(offset++)
      value += (byte & 127) * scale
      if (byte < 128) return value
    }
  }
  const computed = uint()
  const failed = uint()
  const skipped = uint()
  const remaining = uint()
  const total = uint()
  const builds = Array.from({ length: uint() }, () => {
    const value = view.getFloat64(offset, true)
    offset += 8
    const ids = Array.from({ length: uint() }, (_, i) => names[i][uint()])
    return { value, ids }
  })
  return {
    progress: {
      computed,
      failed,
      skipped,
      remaining,
      total,
      best: builds[0]?.value,
    },
    builds,
  }
}
