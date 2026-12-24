// Blob Page Exporter · MIT · https://github.com/van-artist/blob-page-exporter
(() => {
  "use strict";
  const id = "blob-page-exporter";
  if (document.getElementById(id)) return;

  function scan() {
    const seen = new Set();
    const pages = [];
    function add(url, kind) {
      if (!url.startsWith("blob:") || seen.has(url)) return;
      seen.add(url);
      pages.push({ url, kind });
    }
    for (const el of document.querySelectorAll("*")) {
      if (el instanceof HTMLImageElement) add(el.currentSrc || el.src, "img");
      if (el instanceof HTMLCanvasElement && el.width && el.height) {
        pages.push({ canvas: el, kind: "canvas" });
      }
      const bg = getComputedStyle(el).backgroundImage;
      for (const match of bg.matchAll(/url\(["']?(blob:[^"')]+)["']?\)/g)) {
        add(match[1], "background");
      }
    }
    return pages;
  }

  async function png(page, signal) {
    let canvas = page.canvas;
    if (!canvas) {
      const response = await fetch(page.url, { signal });
      if (!response.ok) throw Error("Blob unavailable");
      const blob = await response.blob();
      if (blob.size > 64 * 1024 * 1024) {
        throw Error("Image too large");
      }
      const image = await createImageBitmap(blob);
      try {
        canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        canvas.getContext("2d").drawImage(image, 0, 0);
      } finally {
        image.close();
      }
    }
    return new Promise((resolve, reject) => {
      canvas.toBlob(data => data ? resolve(data) : reject(Error("PNG encoding failed")), "image/png");
    });
  }

  // ZIP32, stored entries. PNG already compresses its pixel data.
  const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
    for (let bit = 0; bit < 8; bit++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
    return n;
  });

  function archive() {
    const files = [], directory = [];
    let offset = 0, size = 0;
    return {
      async append(name, blob) {
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let crc = -1;
        for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
        const label = new TextEncoder().encode(name);
        // Shared fields starting at "version needed to extract".
        const fields = new DataView(new ArrayBuffer(26));
        fields.setUint16(0, 20, true);
        fields.setUint16(8, 33, true); // 1980-01-01
        fields.setUint32(10, ~crc, true);
        fields.setUint32(14, blob.size, true);
        fields.setUint32(18, blob.size, true);
        fields.setUint16(22, label.length, true);
        const local = new Blob(["PK\x03\x04", fields, label]);
        const tail = new DataView(new ArrayBuffer(14));
        tail.setUint32(10, offset, true);
        const entry = new Blob(["PK\x01\x02\x14\x00", fields, tail, label]);
        files.push(local, blob);
        directory.push(entry);
        offset += local.size + blob.size;
        size += entry.size;
      },
      finish() {
        const end = new DataView(new ArrayBuffer(22));
        end.setUint32(0, 0x06054b50, true);
        end.setUint16(8, directory.length, true);
        end.setUint16(10, directory.length, true);
        end.setUint32(12, size, true);
        end.setUint32(16, offset, true);
        return new Blob([...files, ...directory, end], { type: "application/zip" });
      }
    };
  }

  const host = document.createElement("div");
  host.id = id;
  host.style.cssText = "all:initial;position:fixed;right:16px;bottom:16px;z-index:2147483647";
  const root = host.attachShadow({ mode: "open" });
  function element(tag, text, parent = root) {
    const node = document.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  }
  element("style", [
    "section{font:14px/1.5 system-ui;color:#182838;background:white;padding:18px;border-radius:14px;",
    "width:min(310px,80vw);box-shadow:0 6px 35px #10253840;border:1px solid #ccd8de}",
    "strong{font-size:17px}p{margin:10px 0;overflow-wrap:anywhere}",
    "input{width:62px;margin:0 10px 0 4px}button,input{font:inherit;padding:5px;border:1px solid #bccbd2;border-radius:6px}",
    "button{margin-right:6px;background:white;color:inherit;cursor:pointer;padding:6px 10px}",
    "button:first-of-type{background:#006b60;color:white}button:disabled{opacity:.5;cursor:default}"
  ].join(""));
  const panel = element("section", "", root);
  element("strong", "Blob Page Exporter", panel);
  const summary = element("p", "", panel);
  function field(title) {
    const input = element("input", "", element("label", title, panel));
    input.type = "number";
    input.min = 1;
    return input;
  }
  const start = field("From"), end = field("To");
  const status = element("p", "", panel);
  status.setAttribute("role", "status");
  const save = element("button", "Export ZIP", panel);
  const refresh = element("button", "Rescan", panel);
  const close = element("button", "Close", panel);
  let pages, job;

  function reset() {
    pages = scan();
    summary.textContent = pages.length + " items · " + ["img", "canvas", "background"]
      .map(kind => pages.filter(p => p.kind === kind).length + " " + kind).join(" · ");
    start.max = end.max = pages.length;
    start.value = pages.length ? 1 : "";
    end.value = pages.length || "";
    save.disabled = !pages.length;
    status.textContent = pages.length ? "DOM order · inclusive range" : "Load pages, then rescan.";
  }

  async function run() {
    const first = start.valueAsNumber, last = end.valueAsNumber;
    if (![first, last].every(Number.isInteger) || first < 1 || last > pages.length ||
        first > last || last - first >= 65534) {
      status.textContent = "Choose a valid range of up to 65,534 items.";
      return;
    }
    job = new AbortController();
    const { signal } = job;
    start.disabled = end.disabled = refresh.disabled = save.disabled = true;
    close.textContent = "Cancel";
    const zip = archive(), failed = [];
    let total = 0;
    try {
      for (let i = first; i <= last; i++) {
        status.textContent = "Encoding " + i + " / " + last;
        let data;
        try {
          data = await png(pages[i - 1], signal);
        } catch {
          if (signal.aborted) return;
          failed.push(i);
          continue;
        }
        if (signal.aborted) return;
        total += data.size;
        if (total > 256 * 1024 * 1024) {
          status.textContent = "Over 256 MiB. Choose a smaller range.";
          return;
        }
        await zip.append("page_" + String(i).padStart(5, "0") + ".png", data);
        if (signal.aborted) return;
      }
      if (total) {
        const link = element("a", "", panel);
        link.href = URL.createObjectURL(zip.finish());
        link.download = "pages_" + first + "-" + last + ".zip";
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        link.click();
        link.remove();
      }
      status.textContent = "Packed " + (last - first + 1 - failed.length) +
        (failed.length ? " · Failed (" + failed.length + "): " + failed.slice(0, 20).join(", ") : "");
    } catch {
      status.textContent = "Export failed. Try a smaller range.";
    } finally {
      if (signal.aborted) status.textContent = "Cancelled";
      job = null;
      close.textContent = "Close";
      start.disabled = end.disabled = refresh.disabled = save.disabled = false;
    }
  }

  refresh.onclick = reset;
  close.onclick = () => job ? job.abort() : host.remove();
  save.onclick = run;
  document.documentElement.append(host);
  reset();
})();
