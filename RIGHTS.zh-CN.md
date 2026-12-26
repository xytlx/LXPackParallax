> 上一版本的来源记录，按原署名及当时的链接保留。本版请看 [Rights and credits](RIGHTS.md)。

# 权利与来源

**LXPackDelta 是 xytlx 独立制作的非官方工具。不是 Minecraft 官方产品，未经 Mojang 或 Microsoft 批准，与其无关联。与 Modrinth、Prism Launcher 也无关联，未获其背书。**

## 0.1.0 的范围

- xytlx 以 [MIT 许可证](LICENSE) 提供原创程序、界面、图标、文档和虚构样本。网页帮助内嵌完整许可。许可证适用于本项目的原创内容，不授予第三方商标、游戏、模组或整合包的权利。
- `icon.svg`、页面内的包装盒和控件图形由本项目用 SVG 图元绘制。字体采用系统字体。没有引入图标库、第三方字体文件、游戏画面、厂商标识、截图、语言包、真实玩家样本或真实整合包。
- 使用浏览器自带的 ZIP 原始 deflate 解码、文件读取和摘要接口。ZIP 目录解析、CRC 校验、配对、报告和页面均为独立实现。构建及核心测试使用 Node.js 内置模块。可选的浏览器测试需要外部 Playwright 和 Edge，发行物不附带它们及其运行库。
- 演示中的清单、项目标识和散列均为虚构测试值，不用于访问远端。回归测试由代码在内存中生成 ZIP 或在临时目录写入无执行内容的虚构文件。

## 参考与限制

- [Modrinth 公开格式说明](https://support.modrinth.com/en/articles/8802351-modrinth-modpack-format-mrpack) 用于理解字段、路径、覆盖目录和依赖。仅实现本地格式互操作，不接入账号、API 或下载服务。
- [Prism Launcher 议题 1703](https://github.com/PrismLauncher/PrismLauncher/issues/1703) 与 [议题 953](https://github.com/PrismLauncher/PrismLauncher/issues/953) 用于了解区分自加模组和升级核对的需求。未采用其代码、界面、评论原文或附件。
- 参照 [Minecraft 使用规范](https://www.minecraft.net/en-us/usage-guidelines) 限定名称和说明用途。第三方名称归各自权利人。软件由 [xytlx](https://github.com/xytlx/LXPackDelta) 维护和负责。
- 许可证文本参照 [MIT License](https://opensource.org/license/mit)。使用者自行提供有权读取的文件。软件不授予安装、翻译、改编或再分发任何第三方内容的权限。分享核对报告前请检查涉及他人的文件名和信息。

2026-12-22 初筛未发现明确同名软件冲突。商标数据库的检索覆盖有限，未取得完整的逐类核验结果，不能据此认定商标可注册或已获授权。
