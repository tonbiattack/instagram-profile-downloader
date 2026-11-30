// Instagram Profile Downloader — popup

const $ = (id) => document.getElementById(id);
const userInput = $("user");
const startBtn = $("start");
const stopBtn = $("stop");
const statusEl = $("status");

let stats = null;
let dl = null;

function fmt(st, d) {
  const lines = [];
  if (st) {
    const phase = {
      idle: "待機中",
      scroll: "投稿を集めています（スクロール中）",
      fetch: "投稿のメディアを取得しています",
      done: "完了",
    }[st.phase] || st.phase;
    lines.push(`状態: ${phase}`);
    if (st.expected) lines.push(`表示件数: ${st.expected} 件 / 検出: ${st.posts} 件`);
    else lines.push(`検出した投稿: ${st.posts} 件`);
    lines.push(`メディア取得: ${st.fetched} 件（失敗 ${st.failed}）`);
  }
  if (d) {
    lines.push(`ダウンロード: 完了 ${d.done} / 失敗 ${d.failed} / 待ち ${(d.pending || 0) + (d.active || 0)}`);
  }
  return lines.join("\n") || "待機中";
}

function render() {
  statusEl.textContent = fmt(stats, dl);
  stopBtn.disabled = !(stats && ["scroll", "fetch"].includes(stats.phase));
  startBtn.disabled = !!(stats && ["scroll", "fetch"].includes(stats.phase));
}

chrome.runtime.onMessage.addListener((msg) => {
  if (!msg) return;
  if (msg.type === "progress") {
    stats = msg.stats;
    render();
  }
  if (msg.type === "dl") {
    dl = msg;
    render();
  }
  if (msg.type === "error") {
    statusEl.textContent = `エラー: ${msg.message}`;
  }
});

function parseUserFromUrl(url) {
  try {
    const u = new URL(url);
    if (!/(^|\.)instagram\.com$/.test(u.hostname)) return null;
    const seg = u.pathname.split("/").filter(Boolean);
    if (!seg.length) return null;
    const skip = new Set(["p", "reel", "reels", "stories", "explore", "accounts", "direct", "about", "developer"]);
    return skip.has(seg[0]) ? null : seg[0];
  } catch (_) {
    return null;
  }
}

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function ensureContent(tabId) {
  try {
    await chrome.tabs.sendMessage(tabId, { type: "ping" });
    return true;
  } catch (_) {
    try {
      await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
      return true;
    } catch (_) {
      return false;
    }
  }
}

async function navigateAndWait(tabId, url) {
  await chrome.tabs.update(tabId, { url });
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      resolve(false);
    }, 30000);
    function listener(id, info) {
      if (id === tabId && info.status === "complete") {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve(true);
      }
    }
    chrome.tabs.onUpdated.addListener(listener);
  });
}

async function start() {
  const username = userInput.value.trim().replace(/^@/, "");
  if (!/^[A-Za-z0-9._]{1,40}$/.test(username)) {
    statusEl.textContent = "ユーザー名の形式が正しくありません。";
    return;
  }
  const tab = await activeTab();
  if (!tab || !tab.id) return;

  const wanted = `https://www.instagram.com/${username}/`;
  if (!tab.url || !tab.url.startsWith(wanted)) {
    await navigateAndWait(tab.id, wanted);
  }
  const ok = await ensureContent(tab.id);
  if (!ok) {
    statusEl.textContent = "このタブでは実行できません。instagram.com のページで開いてから再試行してください。";
    return;
  }
  await chrome.runtime.sendMessage({ type: "reset" }, () => void chrome.runtime.lastError);
  try {
    await chrome.tabs.sendMessage(tab.id, { type: "start", username });
    statusEl.textContent = "開始しました。このポップアップは閉じても構いません（タブは開いたままにしてください）。";
  } catch (e) {
    statusEl.textContent = `開始できませんでした: ${e.message}`;
  }
}

async function stop() {
  const tab = await activeTab();
  if (tab && tab.id) {
    try {
      await chrome.tabs.sendMessage(tab.id, { type: "stop" });
    } catch (_) {
      /* ignore */
    }
  }
  statusEl.textContent = "停止しました。";
}

startBtn.addEventListener("click", start);
stopBtn.addEventListener("click", stop);

(async () => {
  const tab = await activeTab();
  const guess = tab && parseUserFromUrl(tab.url);
  if (guess) userInput.value = guess;
  const saved = await chrome.storage.local.get("dl");
  if (saved.dl) dl = saved.dl;
  if (tab && tab.id) {
    try {
      const res = await chrome.tabs.sendMessage(tab.id, { type: "ping" });
      if (res && res.stats) stats = res.stats;
    } catch (_) {
      /* not injected yet */
    }
  }
  render();
})();
