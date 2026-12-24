# Blob Page Exporter

Export blob images and readable canvases from the current document to one ZIP of numbered PNGs. No build, server, or runtime dependencies.

**[中文说明](README.zh-CN.md)** · [Script](exporter.js) · [Demo source](demo.html) · [MIT](LICENSE)

## Try it offline

Download the [repository ZIP](https://github.com/van-artist/blob-page-exporter/archive/refs/heads/main.zip), extract it and open **demo.html** in Chromium. Click **Export ZIP**. The three 480 × 640 PNGs should show a blue 01, green 02 and orange 03. Set both fields to 2 to export just the canvas.

## Use on your own document

1. Load the pages you want. For an embedded reader, select the reader frame in DevTools.
2. Review [exporter.js](exporter.js) before running it as a DevTools Snippet. Only run code you understand and trust. The panel opens without starting a download.
3. Check the counts. **Rescan** refreshes the list and resets the range. **From** and **To** are inclusive, starting at 1.
4. Choose **Export ZIP**. **Cancel** discards the batch after the current operation. **Close** removes the panel.

Selecting 4–6 produces `pages_4-6.zip` with names like `page_00004.png`. Failed items leave gaps. The panel reports the first 20 failed indices. “Packed” counts encoded images, so check your browser for the actual download.

## What gets exported?

| Source | Output |
| --- | --- |
| Image with a selected blob URL | Decoded bitmap converted to PNG, including JPEG inputs |
| Canvas with nonzero dimensions | Current readable backing pixels |
| CSS background with a blob URL | Source bitmap without CSS positioning or effects |

The scan follows DOM order, including hidden elements and unrelated graphics. Identical blob URLs count once. Canvas elements count separately. Indices can differ from printed page numbers. This tool captures individual images, not a composite screenshot or PDF.

- Only the current document is scanned. Shadow trees, pseudo-elements and unloaded pages are skipped. Virtualized readers may recycle canvases. Export small batches before scrolling.
- Revoked URLs, unreadable canvases and browser policy restrictions can cause failures. A blank or cleared canvas may yield a blank PNG.
- The archive stays in memory. Each source blob is limited to 64 MiB. A batch exceeding 256 MiB of PNG data is discarded. Decoded images can use substantially more memory.
- The script only fetches blob URLs and does not upload data. Use it only on material you have permission to export. It does not bypass access controls.

## Contributing

Use Python 3.11+ and Node.js for development. Run from the repository root.

```sh
node --check exporter.js
python -m pip install playwright==1.51.0
python -m playwright install chromium
python test.py
```

Include a small synthetic example and a regression test for new source types. For bugs, include the browser version, source type, expected result and panel message. Keep private documents, session information and live blob URLs out of issues.
