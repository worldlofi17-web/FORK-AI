import { getAuthToken } from "./storage";

export const API = ((import.meta as ImportMeta & {env: Record<string,string>}).env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

export async function api(path: string, body?: object) {
  const token = await getAuthToken();
  const response = await fetch(API + "/api/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {"Content-Type":"application/json", ...(token ? {Authorization: "Bearer " + token} : {})},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 422) throw new Error("Check your username and password length.");
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || data.detail?.message ||
    (typeof data.detail === "string" ? data.detail : "Request failed"));
  return data;
}
