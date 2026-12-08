export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/chat") {
      if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
      if (!env.GEMINI_API_KEY) return json({ error: "AI key is not configured on the server yet." }, 503);
      try {
        const body = await request.json();
        const contents = Array.isArray(body.contents) ? body.contents.slice(-16) : [];
        if (!contents.length || contents.some(x => !["user","model"].includes(x.role))) {
          return json({ error: "Invalid chat messages." }, 400);
        }
        const safeContents = contents.map(x => ({
          role: x.role,
          parts: [{ text: String(x.parts?.[0]?.text || "").slice(0, 5000) }]
        }));
        const response = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(env.GEMINI_API_KEY),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: "You are ALPHA AI, a helpful, accurate, friendly assistant created by Shahid Gurgaje. Reply in the language the user uses, including Urdu and Roman Urdu. Be clear and honest; if unsure, say so. Do not claim you can do things you cannot do. Keep answers suitable for a general audience." }] },
              contents: safeContents,
              generationConfig: { temperature: 0.7, maxOutputTokens: 1200 }
            })
          }
        );
        const data = await response.json();
        if (!response.ok) return json({ error: data.error?.message || "AI service error." }, response.status);
        const reply = data.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
        return json({ reply: reply || "Maazrat, is waqt jawab nahi mil saka." });
      } catch (e) {
        return json({ error: "Server error. Please try again." }, 500);
      }
    }
    return env.ASSETS.fetch(request);
  }
};
function json(data, status=200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}