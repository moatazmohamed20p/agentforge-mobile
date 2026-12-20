export type ChatRole = "user" | "assistant" | "system";
export type ChatMessage = { role: ChatRole; content: string };

function completionsUrl(baseUrl: string) {
  const normalized = baseUrl.replace(/\/$/, "");
  if (normalized.endsWith("/chat/completions")) return normalized;
  if (normalized.endsWith("/v1")) return `${normalized}/chat/completions`;
  return `${normalized}/v1/chat/completions`;
}

export async function chatCompletion(params: {
  baseUrl: string;
  model: string;
  messages: ChatMessage[];
  apiKey?: string;
}) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (params.apiKey) headers.Authorization = `Bearer ${params.apiKey}`;
  const response = await fetch(completionsUrl(params.baseUrl), {
    method: "POST",
    headers,
    body: JSON.stringify({ model: params.model, messages: params.messages, temperature: 0.7, stream: false }),
  });
  const raw = await response.text();
  let payload: any = null;
  try { payload = JSON.parse(raw); } catch { /* handled below */ }
  if (!response.ok) throw new Error(payload?.error?.message || raw || `HTTP ${response.status}`);
  const content = payload?.choices?.[0]?.message?.content ?? payload?.response;
  if (typeof content !== "string" || !content.trim()) throw new Error("لم يرجع المزود نصًا من النموذج");
  return content.trim();
}
