// Instagram Profile Downloader — background service worker
// content script から受け取ったファイル URL を chrome.downloads で保存し、
// 完了時に manifest.tsv / metadata.jsonl を書き出す。

const CONCURRENCY = 4;

let queue = [];
let active = 0;
const counters = { queued: 0, done: 0, failed: 0 };
const byId = new Map();
let metas = [];
let saveTimer = null;

function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    chrome.storage.local.set({ queue, counters, metas });
  }, 400);
}

function report() {
  chrome.runtime.sendMessage({ type: "dl", ...counters, active, pending: queue.length }, () => void chrome.runtime.lastError);
  save();
}

function pump() {
  while (active < CONCURRENCY && queue.length) {
    const job = queue.shift();
    active += 1;
    chrome.downloads.download(
      { url: job.url, filename: job.filename, conflictAction: "overwrite", saveAs: false },
      (id) => {
        if (chrome.runtime.lastError || id === undefined) {
          active -= 1;
          counters.failed += 1;
          report();
          pump();
        } else {
          byId.set(id, job);
        }
      },
    );
  }
}

function downloadText(text, filename, mime) {
  const url = `data:${mime};charset=utf-8,` + encodeURIComponent(text);
  chrome.downloads.download({ url, filename, conflictAction: "overwrite", saveAs: false }, () => void chrome.runtime.lastError);
}

function writeManifest(username) {
  if (!metas.length) return;
  const root = `instagram/${username}`;
  const rows = metas
    .slice()
    .sort((a, b) => a.taken_at - b.taken_at)
    .map((m) => {
      const date = m.date || "";
      const type = m.type || (m.files.some((f) => f.endsWith(".mp4")) ? "video" : "image");
      return `${m.code}\t${date}\t${type}\t${m.files.length}\t${m.files.join(",")}`;
    });
  downloadText(`code\tdate\tmedia_type\titems\tfiles\n${rows.join("\n")}\n`, `${root}/manifest.tsv`, "text/tab-separated-values");
  const jsonl = metas.map((m) => JSON.stringify({ code: m.code, pk: m.pk, date: m.date, taken_at: m.taken_at, caption: m.caption, files: m.files })).join("\n");
  downloadText(`${jsonl}\n`, `${root}/metadata.jsonl`, "application/x-ndjson");
}

chrome.downloads.onChanged.addListener((delta) => {
  if (!delta.state) return;
  const job = byId.get(delta.id);
  if (!job) return;
  if (delta.state.current === "complete") {
    byId.delete(delta.id);
    active -= 1;
    counters.done += 1;
    report();
    pump();
  } else if (delta.state.current === "interrupted") {
    byId.delete(delta.id);
    active -= 1;
    counters.failed += 1;
    report();
    pump();
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg) return;
  if (msg.type === "enqueue" && Array.isArray(msg.files)) {
    for (const f of msg.files) {
      if (!f || !f.url || !f.filename) continue;
      queue.push({ url: f.url, filename: f.filename });
      counters.queued += 1;
    }
    const m = msg.meta || {};
    if (m.code) {
      metas.push({
        code: m.code,
        pk: m.pk,
        taken_at: m.taken_at || 0,
        date: (msg.files[0] && String(msg.files[0].name).slice(0, 8)) || "",
        type: msg.files.some((f) => String(f.name).endsWith(".mp4")) ? "video" : "image",
        caption: m.caption || "",
        files: msg.files.map((f) => String(f.name)),
      });
    }
    pump();
    report();
    sendResponse({ ok: true, pending: queue.length });
    return;
  }
  if (msg.type === "done") {
    writeManifest((msg.stats && msg.stats.username) || "instagram");
    sendResponse({ ok: true });
    return;
  }
  if (msg.type === "reset") {
    queue = [];
    active = 0;
    counters.queued = counters.done = counters.failed = 0;
    byId.clear();
    metas = [];
    report();
    sendResponse({ ok: true });
    return;
  }
  if (msg.type === "dlstats") {
    sendResponse({ ...counters, active, pending: queue.length });
    return;
  }
});

(async () => {
  const saved = await chrome.storage.local.get(["queue", "counters", "metas"]);
  if (Array.isArray(saved.queue)) queue = saved.queue;
  if (saved.counters) Object.assign(counters, saved.counters);
  if (Array.isArray(saved.metas)) metas = saved.metas;
  pump();
  report();
})();
