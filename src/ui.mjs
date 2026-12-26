import {lx,lxInstall} from './locale.mjs';
import {readArchive} from './archive.mjs'
import {compare, prepare, inspectLocal, scanFolder, labels, localLabels, envName} from './core.mjs'
import {sample} from './samples.mjs'
import {packTitle, report, warnings, disclaimer, caution, evidence} from './report.mjs'

const $ = id => document.getElementById(id)
const slots = [0,1]
const packs = [null,null], busy = [false,false,false], jobs = [0,0,0]
let local = [], demo = null, current = null
let localView = false, kind = '', shownRows = 50, data = []
const node = (tag, value, className) => {
  const el = document.createElement(tag)
  el.textContent = value
  if (className) el.className = className
  return el
}
function message(id,text='') {
  if (!text) failures.delete(id==='folderError'?2:+id.slice(-1))
  $(id).textContent = text
  $(id).hidden = !text
}
const notifyStatus = text => { $('status').textContent = text }
const emptyInfo = () => lx("Compare top-level JAR files in your mods folder.","只读 mods 顶层 JAR，查找可能另加的文件。")
const template = () => [lx("Drop your existing .mrpack here","拖入当前使用的 .mrpack"),lx("Drop your next .mrpack here","拖入准备升级的 .mrpack")]
const names = () => [lx("current","旧版"),lx("new","新版")]
$('help').onclick = ()=>$('guideHeading').closest('dialog').showModal()
$('close').onclick = ()=>document.querySelector('dialog').close()

function showSlots() {
  const waiting = busy.some(Boolean)
  $('reset').hidden = !(packs.some(Boolean) || local.length || waiting || document.querySelector('.error:not([hidden])'))
  $('swap').disabled = !packs.some(Boolean) || waiting
  for (const i of slots) {
    const btn = $('drop'+i), pack = packs[i]
    btn.classList.toggle('loaded',Boolean(pack))
    btn.setAttribute('aria-busy',String(busy[i]))
    btn.querySelector('.meta').textContent = busy[i] ? lx("Reading manifest…","正在读取清单…") :
      pack ? packTitle(pack)+' · '+pack.entries.length+lx(" files (mods "," 项（模组 ")+pack.mods+lx(')','）') : template()[i]
    if (pack) btn.querySelector('.meta').append(node('span',pack.filename,'filename'))
    btn.querySelector('.choose').textContent = pack ? lx("Replace file","更换文件") : lx("Choose ","选择")+names()[i]+lx(" file","文件")
  }
  $('inputs').classList.toggle('complete',packs.every(Boolean))
  $('forget').hidden = !local.length && !busy[2]
  $('pick').disabled = busy[2]
  if (!busy[2]) $('folderInfo').textContent = local.length ?
    lx("Read ","已读取 ")+local.length+lx(" JARs, "," 个 JAR，")+local.filter(f=>!f.sha512).length+lx(" without hashes."," 个未取得散列。") : emptyInfo()
  for (let i=0;i<3;i++) $('demo'+i).disabled = waiting
}

function render(keep) {
  $('disclaimer').textContent=$('about').textContent=disclaimer()
  const example = demo !== null
  const demos = $('demos')
  if (example && demos.previousElementSibling === $('results')) {
    $('inputs').before(demos)
    $('demo'+demo).focus({preventScroll:true})
  } else if (!example && demos.previousElementSibling !== $('results')) {
    $('results').after(demos)
  }
  $('inputs').hidden = example
  $('leave').hidden = !example
  $('demoLabel').textContent = example ? lx("Sample data","虚构演示中") : lx("Try an example","没有文件？试试虚构样本")
  for (let i=0;i<3;i++) $('demo'+i).setAttribute('aria-pressed',String(i===demo))
  document.body.classList.toggle('demo',example)
  if (!example) showSlots()
  const state = example ? sample(demo) : {a:packs[0],b:packs[1],local}
  current = null
  $('results').hidden = true
  $('rows').replaceChildren()
  data = []
  const {a,b} = state
  if (!a || !b || busy.some(Boolean)) {
    for (const id of ['overview','environment','warnings','filters','count']) $(id).replaceChildren()
    $('search').value = ''
    document.body.classList.remove('ready')
    if (!busy.some(Boolean)) notifyStatus(a || b ? lx("Choose the ","再选择")+(a ? lx("new","新版") : lx("current","旧版"))+lx(" file to compare.","文件即可对照。") : '')
    return
  }
  current = {...state,...compare(a,b),localRows:inspectLocal(a,b,state.local)}
  document.body.classList.add('ready')
  $('results').hidden = false
  $('overview').textContent = (example ? lx("Sample · ","虚构样本 · ") : '')+packTitle(a)+' → '+packTitle(b)
  const env = $('environment')
  env.replaceChildren()
  for (const x of current.env) {
    const changed = x.old !== x.new
    const line = node('div','',changed ? 'changed' : '')
    line.append(node('b',envName(x.key)),node('span',changed ? (x.old || lx("unspecified","未声明"))+' → '+(x.new || lx("unspecified","未声明")) : x.old || lx("unspecified","未声明")))
    env.append(line)
  }
  const notes = warnings(a,b)
  if (current.env.some(x=>x.old !== x.new)) notes.unshift(lx("Environment changed. Check mod compatibility.","运行环境有变化，请核对模组兼容性。"))
  $('warnings').replaceChildren(...notes.map(x=>node('p',x)))
  $('localTab').hidden = !state.local.length
  const extras = current.localRows.filter(r=>r.kind==='personal').length
  $('localTab').textContent = lx("Extra mods · possible additions ","个人模组核对 · 可能另加 ")+extras
  notifyStatus((example ? lx("Sample data. ","虚构演示，") : '')+lx("Compared ","已对照 ")+current.rows.length+lx(" groups. "," 组。")+(state.local.length ? lx("Checked ","本地核对 ")+state.local.length+lx(" local files."," 个文件。") : ''))
  switchView(keep ? keep.local : demo === 2, keep)
}

function switchView(isLocal,keep) {
  localView = isLocal
  kind = keep?.kind || ''
  shownRows = keep?.limit || 50
  $('search').value = keep?.search || ''
  $('localTab').setAttribute('aria-pressed',String(localView))
  $('filesTab').setAttribute('aria-pressed',String(!localView))
  $('scope').textContent = localView ? lx("Top-level JARs only. A matching hash cannot prove origin. Keep the originals and review each file.","只核对顶层 JAR。散列命中表示内容对应，无法证明来源。请保留原件，逐项核对。") : caution()
  data = localView ? current.localRows : current.rows
  const filters = $('filters')
  filters.replaceChildren()
  const choices = {'':lx("All","全部"),...(localView ? localLabels : labels)}
  for (const [key,title] of Object.entries(choices)) {
    const n = key ? data.filter(r=>r.kind===key).length : data.length
    const button = node('button','')
    button.dataset.kind = key
    button.append(node('span',title),node('b',n))
    button.onclick = ()=>{
      kind = key
      shownRows = 50
      list()
    }
    filters.append(button)
  }
  list()
}

function summary(row) {
  const k = row.kind
  const item = node('details','')
  const title = node('summary','')
  const tag = node('span',(localView ? localLabels : labels)[k],'tag '+k)
  const text = node('span','','path')
  if (localView) text.textContent = row.name
  else {
    const paths = items=>items[0]?.path + (items.length > 1 ? lx(" and others · "," 等 ")+items.length+lx(" files"," 项") : '')
    const left = row.old.length && paths(row.old)
    const right = row.new.length && paths(row.new)
    text.textContent = left && right && left !== right ? left+' → '+right : left || right
  }
  title.append(tag,text,node('span',lx("Evidence","证据"),'toggle'))
  item.append(title)
  item.ontoggle = ()=>{
    if (item.open && item.childElementCount === 1) item.append(node('pre',evidence(row)))
  }
  return item
}

function list(append = false) {
  for (const x of $('filters').children) x.setAttribute('aria-pressed',String(x.dataset.kind === kind))
  const query = $('search').value.toLowerCase().trim()
  const matches = f=>[f.path,...f.ids,f.sha1,f.sha512].some(x=>x?.toLowerCase().includes(query))
  const rows = data.filter(r=>(!kind || r.kind===kind) && (!query ||
    (localView ? (r.name+' '+(r.sha512 || '')).toLowerCase().includes(query) :
      r.old.some(matches) || r.new.some(matches))))
  const target = $('rows')
  if (!append) target.replaceChildren()
  const start = target.childElementCount
  target.append(...rows.slice(start,shownRows).map(summary))
  if (append && target.children[start]) target.children[start].firstElementChild.focus()
  if (!rows.length) target.append(node('p',data.length ?
    lx("No matches. Clear search or choose All.","没有匹配结果。请清空搜索框，或选择“全部”。") : lx("Both manifests are empty. Check overrides separately.","两份清单均未列出文件，请另查覆盖目录。"),'none'))
  $('count').textContent = lx("Showing ","显示 ")+Math.min(shownRows,rows.length)+' / '+rows.length+lx(" groups · Open a row to see evidence"," 组 · 点击条目查看证据")
  $('more').hidden = shownRows >= rows.length
}

$('more').onclick = ()=>{shownRows+=50;list(true)}
$('filesTab').onclick = ()=>switchView(false)
$('localTab').onclick = ()=>switchView(true)
$('search').oninput = ()=>{shownRows = 50; list()}

const failures = new Map()
const problems = [["Could not read the file. Check it or use a recent Edge or Chrome.","读取失败。请检查文件能否打开，或用新版 Edge、Chrome 重试。"],
  ["Choose one original .mrpack file at a time. Leave it compressed.","每次请选择一份 .mrpack 原包，无需解压。"],
  ["Invalid or unsupported ZIP directory. Download the complete .mrpack again.","ZIP 目录损坏或格式不支持。请重新下载完整的 .mrpack。"],
  ["This browser cannot decompress the manifest. Try a recent version of Edge or Chrome.","浏览器无法解压此清单。请用新版 Edge 或 Chrome 打开网页。"],
  ["Manifest decompression failed. Download the pack again.","清单解压失败。请重新下载整合包。"],
  ["Decompressed length exceeds the declared size.","解压长度超过清单声明值。"],
  ["Decompressed length does not match the declared size.","解压长度与清单声明不符。"],
  ["Each pack must be 2 GiB or less.","单个整合包限 2 GiB。"],
  ["Split, ZIP64 and incomplete ZIP directories are unsupported.","不支持分卷、ZIP64 或残缺的 ZIP 目录。"],
  ["ZIP directory limit is 16 MiB and 30,000 entries.","ZIP 目录限 16 MiB、30,000 项。"],
  ["Duplicate modrinth.index.json at the root. Choose the original pack.","根目录有重复的 modrinth.index.json。请换用原始包。"],
  ["Missing modrinth.index.json at the root. Choose an original Modrinth .mrpack.","根目录缺少 modrinth.index.json。请选 Modrinth 的 .mrpack 原包。"],
  ["Encrypted manifest. Choose an unencrypted pack.","无法读取加密清单。请换用未加密的整合包。"],
  ["Unsupported ZIP flags. Choose a standard ZIP archive.","清单使用了不支持的 ZIP 标志。请换用普通压缩包。"],
  ["Use a stored or deflated manifest.","清单压缩方式不支持。仅支持 stored 和 deflate。"],
  ["Manifest size must be within 8 MiB before and after compression.","清单压缩前后均限 8 MiB。"],
  ["Stored manifest length differs from the declaration.","清单存储长度不符合声明。"],
  ["ZIP directory and manifest headers disagree. Use the original pack.","ZIP 目录与清单头不一致。请换用原始包。"],
  ["Manifest verification failed. Download the pack again.","清单校验失败。请重新下载整合包。"],
  ["Manifest text must be UTF-8.","清单需要 UTF-8 编码。"],
  ["Invalid manifest JSON. Download the pack again or contact its author.","清单 JSON 损坏。请重新下载或联系整合包作者。"],
  ["Only format 1 Modrinth game manifests are supported.","仅支持格式 1 的 Modrinth 游戏整合包清单。"],
  ["Check name, version, dependencies and files. Limit 10,000 files and 60 dependencies per pack.","请检查清单的名称、版本、依赖和文件列表。每包最多 10,000 项、60 个依赖。"],
  ["Over 10,000 items. Choose only the mods folder.","目录超过 10,000 项。请只选 mods 文件夹。"],
  ["Select the mods folder directly, not its parent.","请直接选名为 mods 的文件夹，别选上层目录。"],
  ["Unusual filename could not be displayed safely. Skip this folder.","有异常文件名，无法安全显示。请跳过文件夹。"],
  ["Choose a mods folder with 1 to 2,000 top-level JARs.","请选择顶层含 1 到 2,000 个 JAR 的 mods 文件夹。"]]
function showFailure(i,err) {
  failures.set(i,err)
  const raw=friendly(err)
  const choice=problems.find(pair=>pair.includes(raw))
  const number=/^(?:Manifest entry |清单第 )([0-9]+)/.exec(raw)?.[1]
  const detail=choice ? lx(...choice) : number ? lx('Manifest entry '+number+' has an invalid path. Use the original pack.','清单第 '+number+' 项路径无效。请换用原始整合包。') : lx('Check the manifest and try again.','请核对清单并重试。')
  if (i===2) message('folderError',detail)
  else message('error'+i,names()[i]+lx(" file could not be loaded. ","未载入。")+detail+lx(" Select the area above to try again."," 点击上方区域重选。"))
}
function friendly(err) {
  return err?.constructor === Error ? err.message : lx("Could not read the file. Check it or use a recent Edge or Chrome.","读取失败。请检查文件能否打开，或用新版 Edge、Chrome 重试。")
}

async function loadPack(i,files) {
  if (!files.length || demo !== null) return
  const token = ++jobs[i]
  busy[i] = true
  packs[i] = null
  message('error'+i)
  notifyStatus(lx("Reading the ","正在读取")+names()[i]+lx(" manifest…","清单…"))
  render()
  try {
    if (files.length !== 1 || !/\.mrpack$/i.test(files[0].name))
      throw Error(lx("Choose one original .mrpack file at a time. Leave it compressed.","每次请选择一份 .mrpack 原包，无需解压。"))
    const {index,overrides} = await readArchive(files[0])
    if (token === jobs[i]) packs[i] = {...prepare(index,overrides),filename:files[0].name}
  } catch (err) {
    if (token === jobs[i]) showFailure(i,err)
  } finally {
    if (token === jobs[i]) { busy[i] = false; render() }
  }
}

for (const i of slots) {
  const input = $('file'+i), btn = $('drop'+i)
  btn.onclick = ()=>input.click()
  input.onchange = ()=>{loadPack(i,Array.from(input.files));input.value=''}
  btn.ondragover = e=>{e.preventDefault();btn.classList.add('over')}
  btn.ondragleave = ()=>btn.classList.remove('over')
  btn.ondrop = e=>{
    e.preventDefault()
    btn.classList.remove('over')
    loadPack(i,Array.from(e.dataTransfer.files))
  }
}
for (const type of ['drop','dragover']) document.addEventListener(type,e=>e.preventDefault())
$('swap').onclick = ()=>{
  packs.reverse()
  for (const i of slots) message('error'+i)
  render()
}
$('pick').onclick = ()=>$('folder').click()
$('folder').onchange = async()=>{
  const files = Array.from($('folder').files)
  $('folder').value = ''
  if (!files.length) return
  const token = ++jobs[2]
  message('folderError')
  busy[2] = true
  local = []
  render()
  try {
    const values = await scanFolder(files,(i,n)=>{
      $('folderInfo').textContent = lx("Calculating local hashes ","正在计算本地散列 ")+i+' / '+n
    },()=>jobs[2]!==token)
    if (token === jobs[2]) local = values
  } catch (err) {
    if (token === jobs[2]) showFailure(2,err)
  } finally {
    if (token === jobs[2]) {busy[2] = false; render()}
  }
}
$('forget').onclick = ()=>{
  jobs[2]++
  busy[2] = false
  local = []
  message('folderError')
  render()
}
for (let i=0;i<3;i++) $('demo'+i).onclick = ()=>{demo=i; render()}
$('leave').onclick = ()=>{demo=null; render(); $('drop0').focus()}
$('reset').onclick = ()=>{
  for (const i of slots) {jobs[i]++;busy[i]=false;packs[i]=null;message('error'+i)}
  $('forget').click()
  $('drop0').focus()
}
$('export').onclick = ()=>{
  const {a,b,local:files} = current
  const text = report(a,b,files,demo !== null)
  const url = URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/plain;charset=utf-8'}))
  const link = document.createElement('a')
  link.href = url
  link.download = 'LXPackParallax-'+(demo === null ? '' : lx("Sample-","虚构演示-"))+lx("Comparison.txt","升级对照报告.txt")
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
  notifyStatus(lx("Report requested. Check your browser downloads.","已请求下载完整报告，请在浏览器的下载记录中查看。"))
}
lxInstall(()=>{
  const keep=current && {local:localView,kind,limit:shownRows,search:$('search').value}
  const expanded=Array.from($('rows').children,(row,i)=>row.open ? i : -1).filter(i=>i>=0)
  for (const [i,err] of failures) showFailure(i,err)
  render(keep)
  for (const i of expanded) if ($('rows').children[i]) $('rows').children[i].open=true
})
render()
