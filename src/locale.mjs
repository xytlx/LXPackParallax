const lxKey='LXPackParallax.language';
function firstLanguage() {
  try { return localStorage.getItem(lxKey)==='zh-CN'?'zh-CN':'en' } catch { return 'en' }
}
function rememberLanguage(code) {
  try { localStorage.setItem(lxKey,code) } catch { /* Storage is optional, including for local files. */ }
}
function updateSwitch(english) {
  document.documentElement.lang=english?'en':'zh-CN';
  document.getElementById('en').setAttribute('aria-pressed',String(english));
  document.getElementById('zh').setAttribute('aria-pressed',String(!english));
  document.querySelector('.lx-languages').setAttribute('aria-label',english?'Language':'语言');
}

// Bind only the initial page copy. User text, imported files and generated results are never traversed.
const lxPage={
  "LXPackParallax · 整合包升级对照器": "LXPackParallax · Compare modpacks",
  "离线 · 只读": "Offline · Read only",
  "使用帮助": "Help",
  "请在允许本地 JavaScript 的新版 Edge 或 Chrome 中打开此文件。": "Open in a recent version of Edge or Chrome with local JavaScript enabled.",
  "整合包升级对照器": "Compare modpack versions",
  "分别放入两版 Modrinth": "Choose two Modrinth",
  "文件，自动对照清单。文件留在本机，不运行模组。": " files. Compare their manifests locally without running any mods.",
  "重新开始": "Start over",
  "虚构演示": "Sample comparison",
  "没有文件？试试虚构样本": "Try an example",
  "日常升级": "Version update",
  "更换加载器": "Loader change",
  "个人模组": "Extra mods",
  "返回我的文件": "Back to my files",
  "选择整合包": "Choose modpacks",
  "旧版整合包": "Current version",
  "拖入当前使用的 .mrpack": "Drop your existing .mrpack here",
  "选择旧版文件": "Choose current file",
  "交换旧版和新版": "Swap current and new versions",
  "新版整合包": "New version",
  "拖入准备升级的 .mrpack": "Drop your next .mrpack here",
  "选择新版文件": "Choose new file",
  "核对个人模组": "Check for extra mods",
  "可选": "Optional",
  "只读 mods 顶层 JAR，查找可能另加的文件。": "Compare top-level JAR files in your mods folder.",
  "选择 mods 文件夹": "Choose mods folder",
  "取消核对": "Stop checking",
  "对照结果": "Comparison",
  "导出完整报告": "Export full report",
  "TXT 包含文件名和散列，分享前请检查。": "The TXT includes filenames and hashes. Check before sharing.",
  "整合包清单": "Pack files",
  "个人模组核对": "Extra mods",
  "搜索文件名、项目编号或散列": "Find a filename, project ID or hash",
  "筛选分类": "Filter by change",
  "再显示 50 组": "Show 50 more groups",
  "关闭帮助": "Close help",
  "第一次使用": "First time here?",
  "准备同一整合包的旧版、新版 .mrpack 原包，无需解压。没有原包可先试虚构样本。": "Use two original .mrpack files for different versions of one pack. Leave them compressed. Try a sample if needed.",
  "每边点选或拖入一份，放反可点中间的交换按钮。点已选区域可换包。出错后重新选这一边即可。": "Select or drop a file on each side. Swap them if the order is wrong. Select a side again to replace its file or retry an import.",
  "先看游戏和加载器，再选分类，展开每一组看证据。导出会保存全部结果到浏览器下载位置，包含本地核对的文件名。": "Check the game and loader first. Filter and open a group to see the evidence. The full report includes local filenames. Find it in browser downloads.",
  "如何理解结果": "Reading the results",
  "比较清单中的全部文件，含可选项与服务端项。项目编号取自特定 Modrinth 下载地址。相同散列支持辨认更名，同项目且散列改变计为更新，版本方向由你指定。多重候选、冲突、证据不足要逐项核对。": "All files in the manifest are included, even optional and server files. Only certain Modrinth URLs provide a project ID. Hashes can indicate renames. The same project with changed hashes suggests an update. Choose the order yourself. Review conflicts and ambiguous matches.",
  "新增、移除表示只在一份清单里找到。网页不验证下载地址和清单真伪，不检查覆盖文件内容、实际安装或运行兼容性。": "Added and removed refer only to these manifests. The tool cannot verify URLs, authenticity, override contents, installed files or compatibility.",
  "可选的 mods 文件夹": "Optional mods folder",
  "直接选择名为 mods 的目录。浏览器可能提示“上传”，网页只在本机读取顶层 JAR 计算 SHA-512，不会发送文件。单个超过 32 MiB、累计超过 512 MiB 或无法读取时保留文件名待核对。目录最多 10,000 项、顶层最多 2,000 个 JAR。": "Choose the folder named mods. The browser may call this an upload. JAR files stay here for local SHA-512 checks. Files over 32 MiB, unreadable files and files beyond the 512 MiB total keep their name only. Up to 10,000 items and 2,000 top-level JARs.",
  "出错或想重来": "Recovering from errors",
  "请用新版 Edge 或 Chrome。每包限 2 GiB，支持普通 ZIP 的 stored 和 deflate 清单，清单压缩前后限 8 MiB、最多 10,000 项。损坏时重新下载原包，不要直接改后缀。": "Use a recent Edge or Chrome. Limit 2 GiB per pack. Stored or deflated manifests up to 8 MiB before and after compression and 10,000 entries are supported. Download damaged files again. Changing the extension will not repair them.",
  "“重新开始”清空当前页面的选择，关闭也不会保存进度。升级前备份整个实例，另建副本测试。异常时退出游戏，回到原实例和备份存档。": "Start over clears your selections. Closing loses progress. Back up the entire instance and saved games. Test a copy before upgrading. If problems occur, exit and return to your original instance and backups.",
  "关于与许可": "About and license",
  "项目维护与反馈 · github.com/xytlx/LXPackParallax": "Support · github.com/xytlx/LXPackParallax"
};
let lxEnglish=typeof document!=='undefined' && firstLanguage()==='en';
export function lx(english,chinese) { return lxEnglish?english:chinese }
export function lxInstall(onChange) {
  const setters=[];
  function bind(value,put) {
    const key=value.trim();
    if (!Object.hasOwn(lxPage,key)) return;
    const target=value.replace(key,()=>lxPage[key]);
    setters.push(()=>put(lx(target,value)));
  }
  const tree=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_TEXT);
  let node;
  while ((node=tree.nextNode())) {
    const ref=node;
    if (!ref.parentElement.closest('svg,script,style,code,pre,textarea,[contenteditable],.lx-languages'))
      bind(ref.data,v=>ref.data=v);
  }
  for (const el of document.querySelectorAll('[title],[aria-label],[placeholder],[alt],[label],[aria-description],[data-tip],[data-title]')) {
    for(const key of ['title','aria-label','placeholder','alt','label','aria-description','data-tip','data-title']) {
      if (el.hasAttribute(key)) bind(el.getAttribute(key),v=>el.setAttribute(key,v));
    }
  }
  function apply() {
    updateSwitch(lxEnglish);
    for(const set of setters) set();
  }
  apply();
  for (const id of ['en','zh']) {
    document.getElementById(id).addEventListener('click',()=>{
      if (lxEnglish===(id==='en')) return;
      lxEnglish=id==='en';
      rememberLanguage(lx('en','zh-CN'));
      apply();
      onChange();
    });
  }
}
