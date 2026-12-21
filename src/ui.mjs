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
  $(id).textContent = text
  $(id).hidden = !text
}
const notifyStatus = text => { $('status').textContent = text }
const emptyInfo = $('folderInfo').textContent
const template = slots.map(i=>$('drop'+i).querySelector('.meta').textContent)
const names = ['旧版','新版']
$('disclaimer').textContent = $('about').textContent = disclaimer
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
    btn.querySelector('.meta').textContent = busy[i] ? '正在读取清单…' :
      pack ? packTitle(pack)+' · '+pack.entries.length+' 项（模组 '+pack.mods+'）' : template[i]
    if (pack) btn.querySelector('.meta').append(node('span',pack.filename,'filename'))
    btn.querySelector('.choose').textContent = pack ? '更换文件' : '选择'+names[i]+'文件'
  }
  $('inputs').classList.toggle('complete',packs.every(Boolean))
  $('forget').hidden = !local.length && !busy[2]
  $('pick').disabled = busy[2]
  if (!busy[2]) $('folderInfo').textContent = local.length ?
    '已读取 '+local.length+' 个 JAR，'+local.filter(f=>!f.sha512).length+' 个未取得散列。' : emptyInfo
  for (let i=0;i<3;i++) $('demo'+i).disabled = waiting
}

function render() {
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
  $('demoLabel').textContent = example ? '虚构演示中' : '没有文件？试试虚构样本'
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
    if (!busy.some(Boolean)) notifyStatus(a || b ? '再选择'+(a ? '新版' : '旧版')+'文件即可对照。' : '')
    return
  }
  current = {...state,...compare(a,b),localRows:inspectLocal(a,b,state.local)}
  document.body.classList.add('ready')
  $('results').hidden = false
  $('overview').textContent = (example ? '虚构样本 · ' : '')+packTitle(a)+' → '+packTitle(b)
  const env = $('environment')
  env.replaceChildren()
  for (const x of current.env) {
    const changed = x.old !== x.new
    const line = node('div','',changed ? 'changed' : '')
    line.append(node('b',envName(x.key)),node('span',changed ? (x.old || '未声明')+' → '+(x.new || '未声明') : x.old || '未声明'))
    env.append(line)
  }
  const notes = warnings(a,b)
  if (current.env.some(x=>x.old !== x.new)) notes.unshift('运行环境有变化，请核对模组兼容性。')
  $('warnings').replaceChildren(...notes.map(x=>node('p',x)))
  $('localTab').hidden = !state.local.length
  const extras = current.localRows.filter(r=>r.kind==='personal').length
  $('localTab').textContent = '个人模组核对 · 可能另加 '+extras
  notifyStatus((example ? '虚构演示，' : '')+'已对照 '+current.rows.length+' 组。'+(state.local.length ? '本地核对 '+state.local.length+' 个文件。' : ''))
  switchView(demo === 2)
}

function switchView(isLocal) {
  localView = isLocal
  kind = ''
  shownRows = 50
  $('search').value = ''
  $('localTab').setAttribute('aria-pressed',String(localView))
  $('filesTab').setAttribute('aria-pressed',String(!localView))
  $('scope').textContent = localView ? '只核对顶层 JAR。散列命中表示内容对应，无法证明来源。请保留原件，逐项核对。' : caution
  data = localView ? current.localRows : current.rows
  const filters = $('filters')
  filters.replaceChildren()
  const choices = {'':'全部',...(localView ? localLabels : labels)}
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
    const paths = items=>items[0]?.path + (items.length > 1 ? ' 等 '+items.length+' 项' : '')
    const left = row.old.length && paths(row.old)
    const right = row.new.length && paths(row.new)
    text.textContent = left && right && left !== right ? left+' → '+right : left || right
  }
  title.append(tag,text,node('span','证据','toggle'))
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
    '没有匹配结果。请清空搜索框，或选择“全部”。' : '两份清单均未列出文件，请另查覆盖目录。','none'))
  $('count').textContent = '显示 '+Math.min(shownRows,rows.length)+' / '+rows.length+' 组 · 点击条目查看证据'
  $('more').hidden = shownRows >= rows.length
}

$('more').onclick = ()=>{shownRows+=50;list(true)}
$('filesTab').onclick = ()=>switchView(false)
$('localTab').onclick = ()=>switchView(true)
$('search').oninput = ()=>{shownRows = 50; list()}

function friendly(err) {
  return err?.constructor === Error ? err.message : '读取失败。请检查文件能否打开，或用新版 Edge、Chrome 重试。'
}

async function loadPack(i,files) {
  if (!files.length || demo !== null) return
  const token = ++jobs[i]
  busy[i] = true
  packs[i] = null
  message('error'+i)
  notifyStatus('正在读取'+names[i]+'清单…')
  render()
  try {
    if (files.length !== 1 || !/\.mrpack$/i.test(files[0].name))
      throw Error('每次请选择一份 .mrpack 原包，无需解压。')
    const {index,overrides} = await readArchive(files[0])
    if (token === jobs[i]) packs[i] = {...prepare(index,overrides),filename:files[0].name}
  } catch (err) {
    if (token === jobs[i]) message('error'+i,names[i]+'未载入。'+friendly(err)+' 点击上方区域重选。')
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
      $('folderInfo').textContent = '正在计算本地散列 '+i+' / '+n
    },()=>jobs[2]!==token)
    if (token === jobs[2]) local = values
  } catch (err) {
    if (token === jobs[2]) message('folderError',friendly(err))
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
  link.download = 'LXPackDelta-'+(demo === null ? '' : '虚构演示-')+'升级对照报告.txt'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
  notifyStatus('已请求下载完整报告，请在浏览器的下载记录中查看。')
}
render()
