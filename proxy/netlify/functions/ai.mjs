// שרת מתווך ל"הדיאטה שלי": מקבל צילום מהאפליקציה, מוסיף את מפתח ה-Gemini השמור בהגדרות, ומחזיר את התשובה.
// המפתח לא נמצא בקוד ולא בטלפון. הגנה: קוד גישה, מקור מורשה, ותקרת שימוש יומית.
import { getStore } from "@netlify/blobs";

const ORIGINS = ["https://rotemshaer-hash.github.io"];
const GEMU = "https://generativelanguage.googleapis.com/v1beta/";
const MODELS = ["gemini-flash-latest", "gemini-2.5-flash"];

const cors = (req) => {
  const o = req.headers.get("origin") || "";
  return {
    "access-control-allow-origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type, x-diet-pass",
    "access-control-max-age": "86400",
    vary: "origin",
  };
};
const out = (req, status, body) => Response.json(body, { status, headers: cors(req) });
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

export default async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return out(req, 405, { error: "method" });
  const key = Netlify.env.get("GEMINI_API_KEY"), pass = Netlify.env.get("DIET_PASS");
  if (!key || !pass) return out(req, 503, { error: "setup", message: "השרת עוד לא הוגדר: חסר מפתח Gemini או קוד גישה." });
  const origin = req.headers.get("origin");
  if (origin && !ORIGINS.includes(origin)) return out(req, 403, { error: "origin" });
  const got = (req.headers.get("x-diet-pass") || "").trim();
  if (!got || !same(got, pass)) return out(req, 401, { error: "pass", message: "קוד הגישה שגוי." });

  let body; try { body = await req.json(); } catch { return out(req, 400, { error: "json" }); }
  if (body.ping) return out(req, 200, { ok: true });
  const { system, parts } = body;
  if (!Array.isArray(parts) || !parts.length || parts.length > 8) return out(req, 400, { error: "parts" });

  // תקרה יומית (מונה משוער, מספיק כדי לעצור שימוש חריג)
  const cap = +(Netlify.env.get("DAILY_CAP") || 80), day = new Date().toISOString().slice(0, 10);
  const store = getStore({ name: "diet-ai-usage", consistency: "strong" });
  const used = +(await store.get(day)) || 0;
  if (used >= cap) return out(req, 429, { error: "cap", message: "הגענו לתקרת השימוש היומית ב-AI. מחר זה יתאפס." });
  await store.set(day, String(used + 1));

  const payload = JSON.stringify({
    system_instruction: { parts: [{ text: String(system || "").slice(0, 8000) }] },
    contents: [{ role: "user", parts }],
    generationConfig: { responseMimeType: "application/json", temperature: 0.2, maxOutputTokens: 8000 },
  });
  let last = { status: 502, message: "" };
  for (const model of MODELS) {
    let r; try {
      r = await fetch(`${GEMU}models/${model}:generateContent`, { method: "POST", headers: { "x-goog-api-key": key, "content-type": "application/json" }, body: payload });
    } catch { last = { status: 502, message: "אין חיבור ל-Gemini." }; continue; }
    if (r.ok) {
      const j = await r.json(), cd = (j.candidates || [])[0];
      const text = cd && cd.content ? (cd.content.parts || []).map((p) => p.text || "").join("") : "";
      return out(req, 200, { text });
    }
    let m = ""; try { m = (await r.json()).error.message || ""; } catch {}
    last = { status: r.status, message: m.slice(0, 160) };
    if (r.status !== 404) break; // 404 = הדגם לא קיים למפתח הזה, מנסים את הבא
  }
  const st = last.status === 429 ? 429 : last.status === 401 || last.status === 403 || /API key/i.test(last.message) ? 503 : 502;
  return out(req, st, { error: st === 429 ? "quota" : st === 503 ? "key" : "upstream", message: st === 429 ? "מכסת ה-Gemini נגמרה לרגע. נסה שוב בעוד דקה." : st === 503 ? "מפתח ה-Gemini שבשרת לא תקין." : "שגיאה מ-Gemini: " + last.message });
};

export const config = { path: "/ai", rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 12 } };
