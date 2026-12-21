const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x)
const safeText = (x, max = 180) => typeof x === 'string' && x.length <= max && x.trim() &&
  !/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/u.test(x)
const fold = x => x.normalize('NFC').toLowerCase()
const isMod = path => /^mods\/.+\.jar$/i.test(path)
const stem = path => fold(path).replace(/[-_. ]v?\d[^/]*\.jar$/, '.jar')

// A matching URL is a claim in a manifest. No remote identity verification.
function projectIds(urls) {
  const ids = new Set()
  if (Array.isArray(urls)) for (const url of urls) {
    if (!safeText(url, 4096)) continue
    const m = /^https:\/\/cdn\.modrinth\.com\/data\/([A-Za-z0-9]{1,16})\/versions\/[A-Za-z0-9]{1,16}\/([^/?#\\\s]+)(?:[?#][^\s\\]*)?$/.exec(url)
    if (m && !/^(?:\.|%2e){1,2}$/i.test(m[2]) && !/%2f|%5c/i.test(m[2])) ids.add(m[1])
  }
  return [...ids]
}

function item(file, i) {
  const path = file?.path
  if (!safeText(path, 700) || /[:\\]/.test(path) || path.split('/').some(p => !p || p === '.' || p === '..'))
    throw Error('清单第 ' + (i+1) + ' 项路径无效。请换用原始整合包。')
  const ids = projectIds(file.downloads)
  const hash = (value, length) => typeof value === 'string' && value.length === length &&
    /^[a-f0-9]+$/i.test(value) ? value.toLowerCase() : null
  const side = key => {
    if (file.env !== undefined && !isObject(file.env)) return '未知'
    const value = file.env?.[key]
    if (value === undefined || value === 'required') return '必需'
    if (value === 'unsupported') return '不支持'
    return value === 'optional' ? '可选' : '未知'
  }
  return {path, ids, id:ids.length === 1 ? ids[0] : null,
    sha1:hash(file.hashes?.sha1,40), sha512:hash(file.hashes?.sha512,128),
    size:Number.isSafeInteger(file.fileSize) && file.fileSize >= 0 ? file.fileSize : null,
    env:'客户端' + side('client') + ' · 服务端' + side('server')}
}

export function prepare(index, overrides = []) {
  if (!isObject(index) || index.formatVersion !== 1 || index.game !== 'minecraft')
    throw Error('仅支持格式 1 的 Modrinth 游戏整合包清单。')
  const {name, versionId, dependencies, files} = index
  if (!safeText(name) || !safeText(versionId) || !isObject(dependencies) ||
      Object.keys(dependencies).length > 60 || !Object.entries(dependencies).every(([k,v]) => safeText(k) && safeText(v)) ||
      !Array.isArray(files) || files.length > 10000)
    throw Error('请检查清单的名称、版本、依赖和文件列表。每包最多 10,000 项、60 个依赖。')
  const entries = files.map(item)
  return {name, version:versionId, dependencies, entries, overrides, mods:entries.filter(f=>isMod(f.path)).length}
}

export const labels = {uncertain:'不确定', update:'更新', rename:'更名', add:'新增', remove:'移除', same:'未变'}
export const localLabels = {personal:'可能另加', check:'待核对', listed:'散列命中'}
export function envName(key) {
  const names = new Map([['minecraft','游戏'],['fabric-loader','Fabric 加载器'],['quilt-loader','Quilt 加载器'],
    ['forge','Forge 加载器'],['neoforge','NeoForge 加载器']])
  return names.get(key) ?? key
}

// Build connected groups rather than letting the first match consume later evidence.
function groups(before, after) {
  const all = before.concat(after)
  const parents = all.map((_,i)=>i)
  function root(i) {
    while (parents[i] !== i) {
      parents[i] = parents[parents[i]]
      i = parents[i]
    }
    return i
  }
  const seen = new Map()
  function connect(key, i) {
    if (seen.has(key)) parents[root(i)] = root(seen.get(key))
    else seen.set(key, i)
  }
  all.forEach((f,i)=>{
    for (const id of f.ids) connect('id:'+id,i)
    if (f.sha512) connect('512:'+f.sha512,i)
    if (f.sha1) connect('1:'+f.sha1,i)
    connect('path:'+fold(f.path),i)
  })
  // Only offer a weak filename hint for otherwise isolated entries.
  const count = new Map()
  all.forEach((_,i)=>count.set(root(i), (count.get(root(i)) ?? 0) + 1))
  const hints = new Map()
  all.forEach((f,i)=>{
    if (!isMod(f.path) || count.get(root(i)) !== 1) return
    const key = stem(f.path)
    if (!hints.has(key)) hints.set(key,[])
    hints.get(key).push(i)
  })
  for (const list of hints.values()) {
    if (list.some(i=>i < before.length) && list.some(i=>i >= before.length) && list.some(i=>!all[i].id))
      for (const i of list) parents[i] = list[0]
  }
  const out = new Map()
  all.forEach((file,i)=>{
    const group = root(i)
    if (!out.has(group)) out.set(group,{old:[],new:[]})
    out.get(group)[i < before.length ? 'old' : 'new'].push(file)
  })
  return [...out.values()]
}

function decide(group) {
  const a = group.old[0], b = group.new[0]
  const unsure = reason => ['uncertain',reason]
  if (group.old.length > 1 || group.new.length > 1)
    return unsure('项目、散列、路径或相近文件名指向多个候选，无法一一对应。')
  if (a?.ids.length > 1 || b?.ids.length > 1) return unsure('同一项的下载地址声明了多个项目。')
  if (!a) return ['add','仅新版清单列出，未找到旧版对应项。']
  if (!b) return ['remove','仅旧版清单列出。可能改名或改为随包提供，请保留原件核对。']
  if (a.id && b.id && a.id !== b.id) return unsure('项目编号冲突，即使同名或散列相同也需核对。')
  const common = ['sha512','sha1'].filter(k=>a[k] && b[k])
  const equal = common.filter(k=>a[k] === b[k])
  const project = a.id && a.id === b.id
  if (equal.length && (equal.length !== common.length || (a.size != null && b.size != null && a.size !== b.size)))
    return unsure('散列或文件大小证据互相矛盾。')
  if (a.env !== b.env || a.env.includes('未知')) return unsure('客户端或服务端的适用条件已变或未知。')
  const basis = common.map(k=>k === 'sha512' ? 'SHA-512' : 'SHA-1').join('、')
  if (equal.length) return a.path === b.path
    ? ['same','路径与 ' + basis + ' 散列相同。']
    : ['rename',basis + ' 散列相同，仅路径或名称改变。']
  if (project && common.length)
    return ['update','同一项目的 ' + basis + ' 散列不同' + (a.path !== b.path ? '，文件也已更名。' : '。')]
  if (project) return unsure('项目相同，缺少可比较的散列。')
  if (fold(a.path) === fold(b.path)) return unsure('路径相同或仅大小写不同，无法确认项目及内容一致。')
  return unsure('文件名相近，缺少相同项目编号或相同散列。')
}

export function compare(a,b) {
  const keys = new Set(['minecraft',...Object.keys(a.dependencies),...Object.keys(b.dependencies)])
  const get = (p,key) => Object.hasOwn(p.dependencies,key) ? p.dependencies[key] : null
  const env = [...keys].map(key=>({key,old:get(a,key),new:get(b,key)}))
  const rows = groups(a.entries,b.entries).map(group=>{
    const [kind,reason] = decide(group)
    return {...group,kind,reason}
  })
  const order = Object.keys(labels)
  rows.sort((x,y)=>order.indexOf(x.kind)-order.indexOf(y.kind))
  return {rows,env}
}

export async function scanFolder(files, progress = ()=>{}, cancelled = ()=>false) {
  if (files.length > 10000) throw Error('目录超过 10,000 项。请只选 mods 文件夹。')
  const jars = []
  for (const file of files) {
    const path = file.webkitRelativePath.split('/')
    if (fold(path[0]) !== 'mods') throw Error('请直接选名为 mods 的文件夹，别选上层目录。')
    if (path.length === 2 && /\.jar$/i.test(file.name)) {
      if (!safeText(file.name,700)) throw Error('有异常文件名，无法安全显示。请跳过文件夹。')
      jars.push(file)
    }
  }
  if (!jars.length || jars.length > 2000) throw Error('请选择顶层含 1 到 2,000 个 JAR 的 mods 文件夹。')
  const out = []
  let remaining = 512 * 1024 * 1024
  for (const jar of jars) {
    if (cancelled()) return []
    progress(out.length+1,jars.length)
    let sha512 = null
    if (jar.size <= Math.min(32 * 1024 * 1024,remaining) && globalThis.crypto?.subtle) {
      remaining -= jar.size
      try {
        const bytes = await crypto.subtle.digest('SHA-512',await jar.arrayBuffer())
        sha512 = Array.from(new Uint8Array(bytes), byte=>byte.toString(16).padStart(2,'0')).join('')
      } catch { /* Unreadable or unsupported. Keep the filename for review. */ }
    }
    out.push({name:jar.name,sha512})
  }
  return out
}

export function inspectLocal(a,b,local) {
  const overrides = new Set([...a.overrides,...b.overrides].map(fold))
  const known = new Set([...a.entries,...b.entries].filter(f=>isMod(f.path)).map(f=>stem(f.path)))
  let incomplete = false
  const indexes = [a,b].map(p=>{
    const matches = new Map()
    for (const f of p.entries) {
      if (!isMod(f.path)) continue
      if (!f.sha512) incomplete = true
      else matches.set(f.sha512, matches.has(f.sha512) ? null : f.path)
    }
    return matches
  })
  return local.map(({name,sha512})=>{
    const path = fold('mods/'+name)
    const result = (kind,reason)=>({kind,name,sha512,reason})
    if (indexes.some(index=>index.get(sha512) === null))
      return result('check','同一清单内多个 JAR 的 SHA-512 匹配，请用散列搜索核对。')
    const hits = indexes.map((index,i)=>index.has(sha512) ? (i ? '新版 ' : '旧版 ')+index.get(sha512) : '').filter(Boolean)
    if (hits.length) return result('listed','SHA-512 匹配 ' + hits.join('、') + '。')
    if (overrides.has(path)) return result('check','覆盖目录里有同名文件，未比较其内容。')
    if (!sha512) return result('check','未取得散列，可能超限、不可读或浏览器不支持。')
    if (known.has(stem(path))) return result('check','清单里有同名或近似名，未匹配 SHA-512。')
    if (incomplete) return result('check','部分模组未声明有效的 SHA-512，无法排除已改名的清单文件。')
    return result('personal','两份清单均未匹配名称或 SHA-512，也可能是改版、改名或随包文件。')
  })
}
