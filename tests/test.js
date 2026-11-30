// content.js の純粋ロジック（DOM/ネットワーク非依存部分）の簡易テスト。
// 実行: node tests/test.js
const fs = require("fs");
const path = require("path");

const src = fs.readFileSync(path.join(__dirname, "..", "content.js"), "utf8");

function load(overrides = {}) {
  const chrome = { runtime: { onMessage: { addListener() {} }, sendMessage() {}, lastError: null } };
  const document = overrides.document || {
    body: { innerText: "yukimi_mito 投稿1933件 フォロワー10.7万人" },
    querySelectorAll: () => [],
    querySelector: () => null,
  };
  const window = { scrollTo() {} };
  const fetchImpl = overrides.fetch || (async () => ({ ok: true, status: 200, json: async () => ({}) }));
  const factory = new Function(
    "chrome",
    "document",
    "window",
    "fetch",
    src + "\nreturn { decodeShortcode, readExpectedCount, jstDate, buildFiles, collectCodes, pickMedia };",
  );
  return factory(chrome, document, window, fetchImpl);
}

let failures = 0;
function check(name, cond, detail) {
  if (cond) {
    console.log(`ok   ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL ${name}${detail ? ": " + detail : ""}`);
  }
}

(async () => {
  const api = load();
  check("decodeShortcode(DI8x3obT1AC) = 3619987527757156354", api.decodeShortcode("DI8x3obT1AC") === "3619987527757156354", api.decodeShortcode("DI8x3obT1AC"));
  check("decodeShortcode rejects bad chars", api.decodeShortcode("!!!") === null);
  check("readExpectedCount parses 投稿1933件", api.readExpectedCount() === 1933, String(api.readExpectedCount()));
  check("jstDate converts UTC to JST date", api.jstDate(1745756163) === "20250427", api.jstDate(1745756163));

  const payload = {
    items: [
      {
        pk: 3596176906716941228n.toString(),
        taken_at: 1745756163,
        caption: { text: "テスト" },
        carousel_media: [
          { media_type: 1, image_versions2: { candidates: [{ width: 640, url: "https://cdn/a-s.jpg" }, { width: 1080, url: "https://cdn/a-l.jpg" }] } },
          { media_type: 2, image_versions2: { candidates: [{ width: 1080, url: "https://cdn/b.jpg" }] }, video_versions: [{ url: "https://cdn/b.mp4" }] },
          { media_type: 1, image_versions2: { candidates: [{ width: 1080, url: "https://cdn/c.jpg" }] } },
        ],
      },
    ],
  };
  const withFetch = load({ fetch: async () => ({ ok: true, status: 200, json: async () => payload }) });
  const r = await withFetch.buildFiles("DI8x3obT1AC");
  check("buildFiles returns 3 files", r.files && r.files.length === 3, JSON.stringify(r));
  check("carousel image uses largest candidate", r.files[0].url === "https://cdn/a-l.jpg" && r.files[0].name === "20250427_DI8x3obT1AC_00.jpg", JSON.stringify(r.files[0]));
  check("carousel video keeps index", r.files[1].url === "https://cdn/b.mp4" && r.files[1].name === "20250427_DI8x3obT1AC_01.mp4", JSON.stringify(r.files[1]));
  check("buildFiles carries caption", r.caption === "テスト");

  const bad = load({ fetch: async () => ({ ok: false, status: 404, json: async () => ({}) }) });
  const rb = await bad.buildFiles("DI8x3obT1AC");
  check("buildFiles reports http error", rb.error === 404, JSON.stringify(rb));

  const missing = load({ fetch: async () => ({ ok: true, status: 200, json: async () => ({ items: [] }) }) });
  const rm = await missing.buildFiles("DI8x3obT1AC");
  check("buildFiles reports noitem", rm.error === "noitem");

  const el = load({
    document: {
      body: { innerText: "" },
      querySelector: () => ({}),
      querySelectorAll: () => [
        { getAttribute: () => "/p/AAA/" },
        { getAttribute: () => "/reel/BBB/?x=1" },
        { getAttribute: () => "/p/AAA/" },
      ],
    },
  });
  const codes = el.collectCodes();
  check("collectCodes dedupes p/reel codes", codes.size === 2 && codes.has("AAA") && codes.has("BBB"), [...codes].join(","));

  console.log(failures ? `\n${failures} failure(s)` : "\nall passed");
  process.exit(failures ? 1 : 0);
})();
