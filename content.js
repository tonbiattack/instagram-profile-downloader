// Instagram Profile Downloader — content script
// ログイン済みページの DOM をスクロールして投稿コードを集め、
// 同じセッションで /api/v1/media/{id}/info/ を叩いて画像・動画 URL を取得する。

const APP_ID = "936619743392459";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let running = false;
let stopRequested = false;

const stats = {
  phase: "idle",
  username: "",
  expected: null,
  posts: 0,
  files: 0,
  fetched: 0,
  failed: 0,
  startedAt: 0,
};

function post(msg) {
  try {
    chrome.runtime.sendMessage(msg, () => void chrome.runtime.lastError);
  } catch (_) {
    /* popup closed */
  }
}

function progress() {
  post({ type: "progress", stats: { ...stats } });
}

function collectCodes() {
  const out = new Set();
  for (const a of document.querySelectorAll('a[href*="/p/"], a[href*="/reel/"]')) {
    const m = (a.getAttribute("href") || "").match(/\/(?:p|reel)\/([^/?#]+)/);
    if (m) out.add(m[1]);
  }
  return out;
}

function readExpectedCount() {
  const text = (document.body && document.body.innerText) || "";
  const patterns = [
    /投稿\s*([\d.,]+)\s*件/,
    /([\d.,]+)\s*件の投稿/,
    /([\d.,]+)\s*posts/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const n = parseInt(m[1].replace(/[.,]/g, ""), 10);
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  return null;
}

function decodeShortcode(code) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  let id = 0n;
  for (const ch of code) {
    const v = alphabet.indexOf(ch);
    if (v < 0) return null;
    id = id * 64n + BigInt(v);
  }
  return id.toString();
}

async function apiJson(url, attempt = 0) {
  const res = await fetch(url, {
    headers: { "x-ig-app-id": APP_ID, "x-requested-with": "XMLHttpRequest" },
    credentials: "include",
  });
  if (res.status === 429 && attempt < 4) {
    await sleep(5000 * (attempt + 1));
    return apiJson(url, attempt + 1);
  }
  if (!res.ok) return { error: res.status };
  try {
    return await res.json();
  } catch (_) {
    return { error: "json" };
  }
}

function pickMedia(item) {
  const candidates = (item.image_versions2 && item.image_versions2.candidates) || [];
  const best = candidates.slice().sort((a, b) => (b.width || 0) - (a.width || 0))[0];
  const videos = item.video_versions || [];
  return {
    img: best ? best.url : null,
    vid: videos[0] ? videos[0].url : null,
    w: best ? best.width : null,
    h: best ? best.height : null,
  };
}

function jstDate(ts) {
  const d = new Date(ts * 1000);
  const y = d.toLocaleString("en-CA", { timeZone: "Asia/Tokyo", year: "numeric" });
  const m = d.toLocaleString("en-CA", { timeZone: "Asia/Tokyo", month: "2-digit" });
  const day = d.toLocaleString("en-CA", { timeZone: "Asia/Tokyo", day: "2-digit" });
  return `${y}${m}${day}`;
}

function safeName(s) {
  return String(s || "").replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 40);
}

async function buildFiles(code) {
  const id = decodeShortcode(code);
  if (!id) return { error: "shortcode" };
  const data = await apiJson(`https://www.instagram.com/api/v1/media/${id}/info/`);
  if (data.error) return { error: data.error };
  const item = data.items && data.items[0];
  if (!item) return { error: "noitem" };

  const media = Array.isArray(item.carousel_media) && item.carousel_media.length
    ? item.carousel_media
    : [item];
  const date = jstDate(item.taken_at);
  const files = [];
  media.forEach((m, i) => {
    const p = pickMedia(m);
    if (p.vid) files.push({ url: p.vid, name: `${date}_${code}_${String(i).padStart(2, "0")}.mp4` });
    else if (p.img) files.push({ url: p.img, name: `${date}_${code}_${String(i).padStart(2, "0")}.jpg` });
  });
  return { files, pk: String(item.pk), taken_at: item.taken_at, caption: (item.caption && item.caption.text) || "" };
}

async function scrollToEnd() {
  let stalls = 0;
  const seen = new Set();
  const deadline = Date.now() + 25 * 60 * 1000;
  while (!stopRequested && Date.now() < deadline) {
    const before = seen.size;
    collectCodes().forEach((c) => seen.add(c));
    window.scrollTo(0, document.body.scrollHeight);
    await sleep(1700);
    collectCodes().forEach((c) => seen.add(c));
    stats.posts = seen.size;
    stats.phase = "scroll";
    progress();
    if (seen.size === before) {
      stalls += 1;
      if (stalls >= 10 && document.querySelector("footer")) break;
    } else {
      stalls = 0;
    }
  }
  return [...seen];
}

async function run(username) {
  running = true;
  stopRequested = false;
  Object.assign(stats, {
    phase: "scroll",
    username,
    expected: readExpectedCount(),
    posts: 0,
    files: 0,
    fetched: 0,
    failed: 0,
    startedAt: Date.now(),
  });
  progress();

  const codes = await scrollToEnd();
  stats.posts = codes.length;
  stats.phase = "fetch";
  progress();

  for (const code of codes) {
    if (stopRequested) break;
    try {
      const r = await buildFiles(code);
      stats.fetched += 1;
      if (r.files && r.files.length) {
        stats.files += r.files.length;
        post({
          type: "enqueue",
          username,
          files: r.files.map((f) => ({ ...f, filename: `instagram/${safeName(username)}/${f.name}` })),
          meta: { code, pk: r.pk, taken_at: r.taken_at, caption: r.caption },
        });
      } else {
        stats.failed += 1;
      }
    } catch (_) {
      stats.failed += 1;
    }
    if (stats.fetched % 5 === 0) progress();
    await sleep(650);
  }

  stats.phase = "done";
  progress();
  post({ type: "done", stats: { ...stats } });
  running = false;
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === "start") {
    if (running) {
      sendResponse({ ok: false, error: "already running" });
      return;
    }
    run(msg.username).catch((e) => {
      post({ type: "error", message: String(e) });
      running = false;
    });
    sendResponse({ ok: true });
    return;
  }
  if (msg && msg.type === "stop") {
    stopRequested = true;
    sendResponse({ ok: true });
    return;
  }
  if (msg && msg.type === "ping") {
    sendResponse({ ok: true, running, stats });
  }
});
