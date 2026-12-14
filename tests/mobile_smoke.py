"""Optional integration test using a synthetic EAN-13 camera and live OFF."""

import os
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def camera(path):
    # EAN-13 3017620422003, leading 3 selects parity LLGGGL.
    left = "0001101 0011001 0010001 0000101 0011011 0001101"
    right = "1011100 1101100 1101100 1110010 1110010 1000010"
    bits = "101" + left.replace(" ", "") + "01010" + right.replace(" ", "") + "101"
    stripe = b"".join(bytes([16 if b == "1" else 235]) * 4 for b in bits)
    white = bytes([235]) * 640
    line = white[:130] + stripe + white[:130]
    frame = white * 120 + line * 240 + white * 120 + bytes([128]) * (640 * 240)
    path.write_bytes(
        b"YUV4MPEG2 W640 H480 F10:1 Ip A1:1 C420jpeg\n" + (b"FRAME\n" + frame) * 5
    )


def smoke():
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        video = Path(tmp) / "ean.y4m"
        camera(video)
        server = ThreadingHTTPServer(
            ("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory="web")
        )
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(
            channel="msedge",
            args=[
                "--use-fake-device-for-media-stream",
                f"--use-file-for-fake-video-capture={video}",
            ],
        )
        page = browser.new_page(
            viewport={"width": 375, "height": 812}, permissions=["camera"]
        )
        page.on("pageerror", lambda e: print(e))
        page.on("console", lambda msg: print(msg.text) if msg.type == "error" else None)
        page.goto(
            "https://kkacha624-netizen.github.io/food-management-app/"
            if os.getenv("TEST_PAGES") == "1"
            else f"http://127.0.0.1:{server.server_port}/"
        )
        page.click("#settings summary")
        page.select_option("#sex", "male")
        page.select_option("#age", "0")
        page.click("#scan")
        expect(page.locator("#food")).to_have_value("Nutella", timeout=25000)
        page.fill("#grams", "15")
        page.click("#save")
        expect(page.locator("#energy")).to_contain_text("80.85")
        page.click("#settings summary")
        assert page.evaluate("document.body.scrollWidth <= innerWidth")
        page.reload()
        expect(page.locator("#energy")).to_contain_text("80.85")
        page.click("#manual")
        page.fill("#food", "sample")
        page.locator("#fields input").nth(1).fill("65")
        page.fill("#grams", "100")
        page.click("#save")
        page.click("#settings summary")
        page.select_option("#sex", "male")
        page.select_option("#age", "0")
        expect(page.locator("#metrics")).to_contain_text("到達")
        expect(page.locator("#metrics")).to_contain_text("不明")
        page.on("dialog", lambda d: d.accept())
        page.locator("#list button").last.click()
        expect(page.locator("#count")).to_contain_text("1 件")
        page.fill("#query", "ご飯 うるち米")
        page.locator("#results button").filter(has_text="01088").click()
        page.fill("#grams", "150")
        page.click("#save")
        page.select_option("#nutrient", "7")
        expect(page.locator("#chart .row")).to_have_count(7)
        page.locator("#list button").first.click()
        expect(page.locator("#chart .row").last).to_contain_text("4.5")
        page.click("details.panel summary")
        expect(page.locator("#micro")).to_contain_text("カルシウム")
        page.fill("#day", "2027-01-03")
        expect(page.locator("#chart .row").first).to_contain_text("12/28")
        assert page.evaluate("document.body.scrollWidth <= innerWidth")
        browser.close()
        server.shutdown()


if __name__ == "__main__":
    smoke()
