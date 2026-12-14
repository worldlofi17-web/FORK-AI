import { API, openAccount } from "../lib/api";
/**
 * FORK AI background service worker (MV3).
 * - Registers the "Fork with AI" context menu and the Alt+Shift+F command.
 * - Proxies AI generation requests to the FastAPI backend (holds host
 *   permissions + auth token; the page/content script never sees keys).
 * - Never logs selected text or AI output — only status codes and IDs.
 */
import { getAuthToken, getSettings } from "../lib/storage";
import type { ContentMessage } from "../lib/messaging";
import type { GenerateRequest } from "../types";

const GENERATE_TIMEOUT_MS = 25_000;

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "fork-ai-fork",
      title: "Fork with AI",
      contexts: ["selection", "editable"],
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "fork-ai-fork" && tab?.id) {
    chrome.tabs.sendMessage(tab.id, { type: "fork:trigger" } satisfies ContentMessage);
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "fork-selection") return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) chrome.tabs.sendMessage(tab.id, { type: "fork:trigger" } satisfies ContentMessage);
});

function userFacingError(status: number | null, fallback: string): string {
  if (status === null) return "Could not connect to FORK AI. Please try again.";
  if (status === 401 || status === 403) return "Authentication required — sign in from the extension settings.";
  if (status === 422) return "Check your selection and try again.";
  if (status === 429) return "Rate limit reached. Please wait a moment and try again.";
  if (status >= 500) return "Suggestions are unavailable right now. Please try again.";
  return fallback;
}

async function callGenerate(payload: GenerateRequest): Promise<Response> {
  const token = await getAuthToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Client": "fork-ai-extension",
  };
  if (!token) return new Response(JSON.stringify({message:"Sign in through Settings to get 5 free texts daily."}), {status:401});
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GENERATE_TIMEOUT_MS);
  try {
    return await fetch(`${API}/api/v1/generate`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        text: payload.text,
        mode: payload.mode,
        variants: payload.variants,
        language: payload.language ?? "auto",
        custom_instruction: payload.custom_instruction ?? null,
      }),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function handleGenerate(payload: GenerateRequest) {
  if (!payload.text || !payload.text.trim()) {
    return { ok: false as const, error: "Select some text first.", code: "empty" };
  }
  if (payload.text.length > 20000) {
    return { ok: false as const, error: "Selection is too long (max 20,000 characters).", code: "too_long" };
  }
  let lastError = "Request failed";
  // Never retry a potentially billable generation automatically.
  for (let attempt = 0; attempt < 1; attempt++) {
    try {
      const res = await callGenerate(payload);
      if (res.ok) {
        const data = (await res.json()) as { request_id?: string; results?: unknown; usage?: { prompt_tokens: number; completion_tokens: number } };

        return { ok: true as const, data: { response: data } };
      }
      const body = (await res.json().catch(() => null)) as { message?: string; detail?: string | {message?: string} } | null;
      return {
        ok: false as const,
        error: res.status >= 500 || res.status === 422
          ? userFacingError(res.status, "Please try again.")
          : body?.message ?? (typeof body?.detail === "string" ? body.detail : body?.detail?.message) ?? userFacingError(res.status, "Please try again."),
        code: String(res.status),
      };
    } catch (e) {
      lastError =
        e instanceof Error && e.name === "AbortError"
          ? "Suggestions took too long. Try again."
          : userFacingError(null, lastError);
    }
  }
  return { ok: false as const, error: lastError, code: "network" };
}

chrome.runtime.onMessage.addListener((msg: ContentMessage, _sender, sendResponse) => {
  switch (msg.type) {
    case "fork:trigger":
      return false; // handled by content script listeners
    case "ui:open-options":
      void (msg.signIn ? openAccount(_sender.tab) : chrome.runtime.openOptionsPage())
        .then(() => sendResponse({ok:true}), () => sendResponse({ok:false,error:"Could not open Settings."}));
      return true;
    case "ai:generate":
      void handleGenerate(msg.payload).then((r) => sendResponse(r));
      return true; // async
    case "settings:get":
      void getSettings().then((s) => sendResponse({ ok: true, data: s }));
      return true;
    default:
      return false;
  }
});
