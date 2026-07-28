const UNKNOWN = "unknown";

function result(id, status, reason) {
  return { id, status, checkedAt: Date.now(), ...(reason ? { reason } : {}) };
}

function normalizeText(value) {
  return String(value || "").replace(/\s+/g, " ").trim().toLowerCase();
}

function hasExactControl(snapshot, labels) {
  const normalizedLabels = labels.map(normalizeText);
  return (snapshot.controls || []).some((control) => normalizedLabels.includes(normalizeText(control.text)));
}

function classify(platform, snapshot, account) {
  const text = normalizeText(snapshot.text);
  const url = String(snapshot.url || "");
  if (snapshot.error) return result(snapshot.id, UNKNOWN, snapshot.error);
  if (/\/login(?:\?|$)/i.test(url) || snapshot.loggedOut === true) {
    return result(snapshot.id, UNKNOWN, `${platform} 未登录，无法确认`);
  }

  if (platform === "AtCoder") {
    if (text.includes("you have registered") || text.includes("参加登録済み") || text.includes("登録済み")) return result(snapshot.id, "registered");
    if (hasExactControl(snapshot, ["Register", "Participate", "参加登録"])) return result(snapshot.id, "unregistered");
  }

  if (platform === "牛客网") {
    if (text.includes("已报名") || hasExactControl(snapshot, ["取消报名", "进入比赛"])) return result(snapshot.id, "registered");
    if (hasExactControl(snapshot, ["报名", "立即报名", "报名参赛"])) return result(snapshot.id, "unregistered");
  }

  if (platform === "Codeforces") {
    const handle = normalizeText(account);
    const exactHandleFound = handle && text.split(/[^a-z0-9_.-]+/i).some((token) => token.toLowerCase() === handle);
    if (exactHandleFound) return result(snapshot.id, "registered");
    if (hasExactControl(snapshot, ["Register", "Register for contest"])) return result(snapshot.id, "unregistered");
    if (text.includes("registration is closed") || text.includes("registration closed")) return result(snapshot.id, UNKNOWN, "报名已关闭，但页面未提供可验证的账号状态");
  }

  return result(snapshot.id, UNKNOWN, "平台页面没有可识别的明确报名证据");
}

function platformUrl(contest) {
  const parsed = new URL(contest.url);
  if (contest.platform === "AtCoder") {
    const match = parsed.pathname.match(/\/contests\/([^/]+)/);
    return match ? `https://atcoder.jp/contests/${match[1]}/register` : contest.url;
  }
  if (contest.platform === "Codeforces") {
    const match = parsed.pathname.match(/\/(?:contest|contests)\/(\d+)/);
    return match ? `https://codeforces.com/contestRegistration/${match[1]}` : contest.url;
  }
  return contest.url;
}

async function snapshotPage(contest) {
  let tab;
  try {
    tab = await chrome.tabs.create({ url: platformUrl(contest), active: false });
    await waitForComplete(tab.id, 15000);
    const [{ result: snapshot }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => ({
        text: document.body?.innerText || "",
        url: location.href,
        title: document.title,
        loggedOut: Boolean(document.querySelector('a[href*="/login"], #nav-login, .nav-account-login')),
        controls: Array.from(document.querySelectorAll("button, input[type=submit], a.btn, a.button, .btn, .button"))
          .slice(0, 200)
          .map((element) => ({ text: element.textContent || element.value || "" })),
      }),
    });
    return { id: contest.id, ...snapshot };
  } catch (error) {
    return { id: contest.id, error: error instanceof Error ? error.message : "页面读取失败" };
  } finally {
    if (tab?.id) await chrome.tabs.remove(tab.id).catch(() => {});
  }
}

function waitForComplete(tabId, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      reject(new Error("平台页面加载超时"));
    }, timeoutMs);
    const listener = (updatedId, info) => {
      if (updatedId !== tabId || info.status !== "complete") return;
      clearTimeout(timer);
      chrome.tabs.onUpdated.removeListener(listener);
      resolve();
    };
    chrome.tabs.onUpdated.addListener(listener);
    chrome.tabs.get(tabId).then((current) => {
      if (current.status === "complete") {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    }).catch(() => {});
  });
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.action !== "check" || !Array.isArray(message.contests)) return;
  (async () => {
    const safeContests = message.contests.slice(0, 30).filter((contest) => contest && typeof contest.id === "string" && typeof contest.url === "string");
    const results = [];
    for (const contest of safeContests) {
      const snapshot = await snapshotPage(contest);
      results.push(classify(contest.platform, snapshot, contest.account));
    }
    sendResponse({ results });
  })();
  return true;
});
