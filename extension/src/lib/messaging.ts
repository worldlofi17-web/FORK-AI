import type { GenerateRequest, GenerateResponse } from "../types";

export type ContentMessage =
  | { type: "fork:visible" }
  | { type: "fork:trigger" }
  | { type: "ui:open-options"; signIn?: boolean }
  | { type: "ui:open-popup" }
  | { type: "ai:generate"; requestId: string; payload: GenerateRequest }
  | { type: "settings:get" };

export interface BgSuccess<T> {
  ok: true;
  data: T;
}
export interface BgFailure {
  ok: false;
  error: string;
  code?: string;
}
export type BgResponse<T> = BgSuccess<T> | BgFailure;

export function sendToBackground<T>(msg: ContentMessage): Promise<BgResponse<T>> {
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage(msg, (res: BgResponse<T>) => {
        if (chrome.runtime.lastError) {
          resolve({ ok: false, error: chrome.runtime.lastError.message ?? "Extension error", code: "runtime" });
        } else {
          resolve(res ?? { ok: false, error: "No response from background worker", code: "empty" });
        }
      });
    } catch (e) {
      resolve({ ok: false, error: e instanceof Error ? e.message : "Extension error", code: "throw" });
    }
  });
}

export interface GenerateReply {
  response: GenerateResponse;
}
