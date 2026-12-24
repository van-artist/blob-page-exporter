"""Offline smoke tests. Run from the repository root with Python and Playwright."""
import os
from pathlib import Path
from zipfile import ZipFile

from playwright.sync_api import sync_playwright


def export(first, last):
    page.get_by_label("From").fill(str(first))
    page.get_by_label("To").fill(str(last))
    with page.expect_download() as event:
        save.click()
    with ZipFile(event.value.path()) as archive:
        assert archive.testzip() is None
        assert archive.namelist() == [f"page_{i:05}.png" for i in range(first, last + 1)]
        for name in archive.namelist():
            data = archive.read(name)
            assert data.startswith(b"\x89PNG\r\n\x1a\n")
            assert data[16:24] == bytes.fromhex("000001e000000280")
            pixel = page.evaluate("""async bytes => {
              const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
              const ctx = document.createElement("canvas").getContext("2d");
              ctx.drawImage(bitmap, 0, 0);
              return Array.from(ctx.getImageData(0,0,1,1).data);
            }""", list(data))
            expected = {1: (24,70,91), 2: (0,107,96), 3: (172,72,38)}
            assert all(abs(a-b) <= 3 for a,b in zip(pixel, expected[int(name[5:10])]))


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page = browser.new_page()
    page.set_default_timeout(5000)
    page.goto(Path("demo.html").resolve().as_uri())
    save = page.get_by_text("Export ZIP")
    status = page.get_by_role("status")
    save.wait_for()
    page.add_script_tag(path="exporter.js")
    assert save.count() == 1
    export(1, 3)
    export(2, 2)
    page.get_by_label("From").fill("3")
    save.click()
    assert "valid range" in status.inner_text()
    page.evaluate("""() => {
      document.body.append(document.querySelector('img').cloneNode());
      const img = new Image();
      img.src = URL.createObjectURL(new Blob(['bad']));
      URL.revokeObjectURL(img.src);
      document.body.append(img);
    }""")
    page.get_by_text("Rescan").click()
    assert page.get_by_label("To").input_value() == "4"
    page.evaluate("""() => {
      const buttons = document.querySelector('#blob-page-exporter').shadowRoot.querySelectorAll('button');
      buttons[0].click();
      buttons[2].click();
    }""")
    page.get_by_text("Cancelled").wait_for()
    with page.expect_download() as download:
        save.click()
    assert "Failed (1): 4" in status.inner_text()
    with ZipFile(download.value.path()) as archive:
        assert len(archive.namelist()) == 3
    page.get_by_text("Close").click()
    assert save.count() == 0
    page.set_content("<p>Empty</p>")
    page.add_script_tag(path="exporter.js")
    assert save.is_disabled()
    browser.close()
    print("Browser checks passed")
