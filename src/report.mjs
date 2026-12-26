import {lx} from './locale.mjs';
import {compare, inspectLocal, labels, localLabels, envName} from './core.mjs'

export const disclaimer = () => lx("Independent tool from xytlx. No affiliation with or endorsement by Mojang, Microsoft, Modrinth or Prism Launcher.","非官方独立工具，由 xytlx 提供。与 Mojang、Microsoft、Modrinth 和 Prism Launcher 无关联，未经其批准或背书。")
export const caution = () => lx("Removed means absent from the new manifest. Keep your files, back up the instance and saved games and test a copy.","移除只表示旧版清单曾列出。请先备份整个实例和存档，在副本中核对，切勿据此直接删文件。")

export function packTitle(pack) {
  return pack.name + ' · ' + pack.version
}

export function fileEvidence(f) {
  return [f.path,lx("Project ID  ","项目编号  ") + (f.ids.join(' / ') || lx("unrecognized","未识别")),
    'SHA-512  ' + (f.sha512 || lx("unavailable","不可用")),'SHA-1  ' + (f.sha1 || lx("unavailable","不可用")),
    lx("Size  ","大小  ") + (f.size === null ? lx("unspecified","未声明") : f.size+lx(" bytes"," 字节")),f.env].join('\n')
}

export function evidence(row) {
  if (row.name) return row.reason + lx("\nLocal SHA-512  ","\n本地 SHA-512  ") + (row.sha512 || lx("unavailable","未取得"))
  const lines = [row.reason]
  for (const [title,items] of [[lx("current","旧版"),row.old],[lx("new","新版"),row.new]]) {
    lines.push('', title + ' · ' + items.length + lx(" files"," 项"))
    for (const f of items) lines.push(fileEvidence(f))
  }
  return lines.join('\n')
}

export function warnings(a,b) {
  const notes = []
  if (a.name !== b.name) notes.push(lx("Pack names differ. Check your selections.","两份整合包名称不同，请确认选对了版本。"))
  if (a.version === b.version && a.name === b.name) notes.push(lx("Identical names and versions. Check whether you picked the same pack twice.","名称和版本号相同，请确认没有重复选择。"))
  if (!a.dependencies.minecraft || !b.dependencies.minecraft) notes.push(lx("Incomplete game version information.","游戏版本信息不完整。"))
  if (a.overrides.length || b.overrides.length) notes.push(lx("Additional JARs in overrides. Current ","覆盖目录另含 JAR，旧版 ")+a.overrides.length+
    lx(", new "," 个，新版 ")+b.overrides.length+lx(". Check their contents separately."," 个。未比较其内容，请单独核对。"))
  if ([a,b].some(p=>p.entries.some(f=>!f.sha512 || !f.sha1)))
    notes.push(lx("Some files lack valid hashes. Only available evidence was used.","部分文件缺少有效散列，仅使用可用证据。"))
  return notes
}

export function report(a,b,local,demo) {
  const {rows,env} = compare(a,b)
  const lines = [lx("LXPackParallax modpack comparison","LXPackParallax 整合包升级对照报告")+(demo ? lx(" (sample)","（虚构演示）") : ''),disclaimer(),'',
    lx("Current  ","旧版  ")+packTitle(a)+' · '+a.entries.length+lx(" files"," 项"),lx("New  ","新版  ")+packTitle(b)+' · '+b.entries.length+lx(" files"," 项"),
    caution(),lx("Only manifest declarations are compared. Overrides, actual installations and compatibility have not been verified.","仅比较清单声明，覆盖目录内容、实际安装和运行兼容性均未验证。"),...warnings(a,b),'',lx("Game and loaders","游戏与加载器")]
  for (const x of env) lines.push(envName(x.key)+'  '+(x.old ?? lx("unspecified","未声明"))+' → '+(x.new ?? lx("unspecified","未声明")))
  lines.push('',lx("Manifest file groups","文件清单 · 按组计数"),Object.entries(labels).map(([k,v])=>
    v+' '+rows.filter(r=>r.kind === k).length).join('  '))
  for (const [n,row] of rows.entries()) lines.push('',(n+1)+'. '+labels[row.kind],evidence(row))
  if (local.length) {
    lines.push('',lx("Local mods folder · A match cannot establish origin","本地 mods 文件夹 · 仅供核对，无法证明来源"))
    for (const row of inspectLocal(a,b,local)) lines.push('',localLabels[row.kind]+'  '+row.name,evidence(row))
  }
  return lines.join('\r\n').replace(/(?<!\r)\n/g,'\r\n')+'\r\n'
}
