# Blob Page Exporter

将网页中已经加载的 blob 图片、可读取的 Canvas 和使用 blob 地址的 CSS 背景图转为 PNG，按顺序打包成一个 ZIP。脚本在浏览器本地运行，无需安装依赖，不上传图片。

[English](README.md) · [脚本源码](exporter.js) · [MIT 许可证](LICENSE)

## 先用示例试一下

下载[仓库压缩包](https://github.com/van-artist/blob-page-exporter/archive/refs/heads/main.zip)，解压后用 Chromium 打开 **demo.html**。点击右下角的 **Export ZIP**，解压下载的文件，应得到蓝色 01、绿色 02、橙色 03 三张 480 × 640 的 PNG。将 From 和 To 都设为 2 可以单独导出中间的 Canvas。

## 在自己的网页使用

1. 先滚动到需要的页面，等待渲染完成。如果阅读器在 iframe 中，请在开发者工具中选择对应的执行上下文。
2. 阅读并确认信任 [exporter.js](exporter.js) 的代码，然后在开发者工具的「源代码 → 代码段」中新建代码段，粘贴并运行。脚本只打开面板，下载需要手动触发。
3. 检查各类图片数量。页面内容变化后点 **Rescan** 重新扫描，范围会重置。**From** 和 **To** 从 1 开始，包含两端。
4. 点击 **Export ZIP** 导出。**Cancel** 会在当前操作结束后丢弃本批结果，**Close** 关闭面板。

例如选择 4 到 6，会得到 `pages_4-6.zip`。若第 5 项失败，包内保留 `page_00004.png` 和 `page_00006.png`。面板最多列出前 20 个失败序号。Packed 表示打包成功的数量，请在浏览器中确认下载结果。

## 使用边界

- 序号按 DOM 顺序排列，可能包含隐藏图片、图标等，与原文页码可能不同。相同 blob 地址只取一次，Canvas 单独计数。导出的是独立位图，不合成整页，也不保留 CSS 效果。
- 仅扫描当前文档，不进入 Shadow DOM，不处理伪元素或尚未加载的页面。部分阅读器会复用 Canvas，建议每屏导出后再滚动。
- 失效的 blob 地址、禁止读取的 Canvas 或浏览器策略可能导致失败。已清空的 Canvas 可能导出空白图。
- 单个源 blob 上限为 64 MiB。整批 PNG 超过 256 MiB 时会放弃本次打包。解码还会占用额外内存，建议分批操作。
- 仅处理你有权导出的材料。脚本不绕过访问控制。

开发与测试见[贡献说明](README.md#contributing)。反馈问题时请附浏览器版本、图片类型和面板提示，避免提交私人文档或会话信息。
