const REQUEST_TYPE = "CP_BLOG_REGISTRATION_CHECK";
const RESPONSE_TYPE = "CP_BLOG_REGISTRATION_RESULT";
const VERSION = 1;

window.addEventListener("message", async (event) => {
  if (event.source !== window || event.origin !== window.location.origin) return;
  const data = event.data;
  if (!data || data.type !== REQUEST_TYPE || data.version !== VERSION) return;

  if (data.action === "ping") {
    window.postMessage({ type: RESPONSE_TYPE, version: VERSION, action: "pong" }, window.location.origin);
    return;
  }
  if (data.action !== "check" || typeof data.requestId !== "string" || !Array.isArray(data.contests)) return;

  let results;
  try {
    const response = await chrome.runtime.sendMessage({ action: "check", contests: data.contests });
    results = Array.isArray(response?.results) ? response.results : [];
  } catch {
    results = data.contests.map((contest) => ({ id: contest.id, status: "unknown", checkedAt: Date.now(), reason: "扩展后台无法完成检测" }));
  }
  window.postMessage({ type: RESPONSE_TYPE, version: VERSION, requestId: data.requestId, results }, window.location.origin);
});
