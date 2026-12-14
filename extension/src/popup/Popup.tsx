import { api, openAccount } from "../lib/api";
import { getAuthToken } from "../lib/storage";
import { GitFork, Settings as SettingsIcon, Zap } from "lucide-react";
import { useEffect, useState } from "react";
export function Popup() {
  const [session,setSession]=useState<"loading"|"guest"|"saved">("loading");
  const [plan,setPlan]=useState<{pro:boolean;remaining:number}|null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function forkSelection() {
    setBusy(true);
    setError("");
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const tabId = tab?.id;
      if (tabId == null || (tab.url && !/^(https?|file):/.test(tab.url))) {
        setError("Open a regular webpage and select text there. Chrome internal pages are protected.");
        return;
      }
      const send = () => chrome.tabs.sendMessage<{ type: string }, { ok: boolean; error?: string }>(
        tabId, { type: "fork:trigger" }, { frameId: 0 }
      );
      let result;
      try {
        result = await send();
      } catch (err) {
        if (!(err instanceof Error && err.message.includes("Receiving end does not exist"))) throw err;
        // Tabs already open during installation may lack the content script.
        const files = chrome.runtime.getManifest().content_scripts?.[0].js;
        if (!files?.length) throw err;
        await chrome.scripting.executeScript({ target: { tabId }, files });
        // The bundled loader imports the UI asynchronously.
        for (const delay of [80, 180, 400, 800]) {
          await new Promise(resolve => setTimeout(resolve, delay));
          try {
            result = await send();
            break;
          } catch (retry) {
            if (!(retry instanceof Error && retry.message.includes("Receiving end does not exist"))) throw retry;
          }
        }
      }
      if (result?.ok) window.close();
      else setError(result?.error || "Refresh the webpage, select the text again and retry.");
    } catch {
      setError("Cannot reach this page. Check site access or refresh the tab. Try a regular webpage outside the Chrome Web Store.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void chrome.tabs.query({ active: true, currentWindow: true }).then(async ([tab]) => {
      if (tab?.id == null) return;
      const state = await chrome.tabs.sendMessage(tab.id, { type: "fork:visible" }, { frameId: 0 });
      if (state?.visible) window.close();
    }).catch(() => {});
    void getAuthToken().then(async token => {
      if (!token) return setSession("guest");
      setSession("saved");
      const data = await api("account");
      if (!data) setSession("guest");
      setPlan(data);
    }).catch(()=>setError("Could not refresh your balance. Please retry shortly."));
  }, []);
  return (
    <div className="p-4">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-[#6d28d9]">
          <GitFork size={16} className="text-white" strokeWidth={2.5} />
        </span>
        <div>
          <p className="text-sm font-extrabold tracking-tight">FORK AI</p>
          <p className="text-[10px] text-muted">One thought. Multiple possibilities.</p>
        </div>
        <span className="ml-auto text-xs font-bold text-mint">{plan ? plan.pro ? "PRO" : plan.remaining + "/5 left" : "FORK AI"}</span>
      </div>

      <button
        disabled={busy || session==="loading"}
        onClick={session==="saved" ? forkSelection : () => void openAccount()}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-2.5 text-xs font-bold text-white transition hover:bg-accentsoft"
      >
        <Zap size={13} /> {session==="loading" ? "Loading..." : session==="guest" ? "Sign in or create account" : busy ? "Opening..." : "Fork selected text in this tab"}
      </button>
      {error && <p role="alert" className="mt-2 rounded-lg bg-red-400/10 p-2 text-xs text-red-200">{error}</p>}

      <p className="my-3 text-xs text-muted">Select text and press Alt+Shift+F. Five free texts daily, reset at midnight IST.</p>
      <button className="flex w-full items-center justify-center gap-2 rounded-xl bg-surface py-2 text-xs" onClick={()=>session==="saved" ? chrome.runtime.openOptionsPage() : openAccount()}>
        <SettingsIcon size={14}/> Settings &middot; {plan?.pro ? "Manage Pro" : "Pro &#8377;99/month"}
      </button>
    </div>
  );
}
