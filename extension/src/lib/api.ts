import { getAuthToken, setAuthToken } from "./storage";

export const API = ((import.meta as ImportMeta & {env: Record<string,string>}).env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

export async function api(path: string, body?: object) {
  const token = await getAuthToken();
  const response = await fetch(API + "/api/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {"Content-Type":"application/json", ...(token ? {Authorization: "Bearer " + token} : {})},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (path === "account" && response.status === 401 && token === await getAuthToken()) {
    await setAuthToken(null);
    return null;
  }
  if (response.status === 422) throw new Error("Check your username and password length.");
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || data.detail?.message ||
    (typeof data.detail === "string" ? data.detail : "Request failed"));
  return data;
}


export async function openAccount(tab?: chrome.tabs.Tab) {
  const source = tab ?? (await chrome.tabs.query({active:true,currentWindow:true}))[0];
  if (source?.id == null) return chrome.runtime.openOptionsPage();
  await chrome.tabs.create({
    url: chrome.runtime.getURL("src/options/options.html#signin"),
    windowId: source.windowId,
    openerTabId: source.id,
  });
}

export async function returnToSource() {
  if (location.hash !== "#signin") return false;
  const current = await chrome.tabs.getCurrent();
  if (current?.openerTabId == null || !current.active) return false;
  try {
    await chrome.tabs.update(current.openerTabId, {active:true});
    window.close();
    return true;
  } catch {
    // The original tab may have closed while the user was signing in.
    return false;
  }
}
