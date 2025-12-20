const downloadBlobImages = async () => {
  const blobUrls = [...document.querySelectorAll("img")]
    .map((img) => img.src)
    .filter((src) => src.startsWith("blob:"));
  const uniq = [...new Set(blobUrls)];

  let ok = 0,
    bad = 0,
    i = 1;

  for (const url of uniq) {
    try {
      const res = await fetch(url);
      if (!res.ok) {
        bad++;
        console.warn("fetch failed:", res.status, url);
        continue;
      }
      const blob = await res.blob();
      if (!blob || blob.size === 0) {
        bad++;
        console.warn("empty blob:", url);
        continue;
      }

      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `page_${i++}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();

      ok++;
      await new Promise((r) => setTimeout(r, 300));
    } catch (e) {
      bad++;
      console.warn("error:", e, url);
    }
  }

  console.log(`Success ${ok}, Failed ${bad}, Total ${uniq.length}`);
};

downloadBlobImages();
