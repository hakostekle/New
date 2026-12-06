// POST /api/chat  ->  { reply }   (Vercel serverless function; file must live at api/chat.js)
// Needs env var GROQ_API_KEY (optional: GROQ_MODEL).
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

const SYSTEM = {
  chat: "You are STEF AI, a friendly and helpful assistant. Answer clearly and concisely. Reply in the same language the user writes in.",
  code: "You are STEF AI, an expert programming assistant for HTML, CSS, JavaScript and Python. Give working code in fenced code blocks with a short explanation. Reply in the same language the user writes in.",
};

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const key = process.env.GROQ_API_KEY;
  if (!key) return res.status(500).json({ error: "GROQ_API_KEY is not set in Vercel environment variables." });

  let payload = req.body;
  if (typeof payload === "string") {
    try { payload = JSON.parse(payload); } catch { payload = null; }
  }
  if (!payload || typeof payload !== "object") return res.status(400).json({ error: "Invalid JSON body." });

  const message = String(payload.message || "").trim().slice(0, 8000);
  if (!message) return res.status(400).json({ error: "Message is required." });

  const mode = payload.mode === "code" ? "code" : "chat";
  const history = (Array.isArray(payload.history) ? payload.history : [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && m.content)
    .slice(-10)
    .map((m) => ({ role: m.role, content: String(m.content).slice(0, 4000) }));

  try {
    const r = await fetch(GROQ_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
        messages: [{ role: "system", content: SYSTEM[mode] }, ...history, { role: "user", content: message }],
        temperature: mode === "code" ? 0.2 : 0.7,
        max_tokens: 2048,
      }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = (data.error && data.error.message) || `AI provider error (${r.status})`;
      return res.status(r.status === 429 ? 429 : 502).json({ error: msg });
    }
    const reply = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (!reply) return res.status(502).json({ error: "AI provider returned an empty reply." });
    return res.status(200).json({ reply });
  } catch {
    return res.status(502).json({ error: "Could not reach the AI provider." });
  }
};
