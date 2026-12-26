// שרת מתווך ל"הדיאטה שלי": מקבל צילום מהאפליקציה, מוסיף את מפתח ה-Gemini השמור בהגדרות, ומחזיר את התשובה.
// המפתח לא נמצא בקוד ולא בטלפון. פתוח לכולם: 2 צילומים ביום לכל טלפון (בדיקות דם לא נספרות), תקרה יומית כללית, מקור מורשה.
import { getStore } from "@netlify/blobs";

const ORIGINS = ["https://rotemshaer-hash.github.io"];
const GEMU = "https://generativelanguage.googleapis.com/v1beta/";
const MODELS = ["gemini-flash-latest", "gemini-2.5-flash"];

const cors = (req) => {
  const o = req.headers.get("origin") || "";
  return {
    "access-control-allow-origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type, x-diet-dev",
    "access-control-max-age": "86400",
    vary: "origin",
  };
};
const out = (req, status, body) => Response.json(body, { status, headers: cors(req) });

export default async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return out(req, 405, { error: "method" });
  const key = Netlify.env.get("GEMINI_API_KEY");
  if (!key) return out(req, 503, { error: "setup", message: "הצילום עוד לא הופעל בשרת." });
  const origin = req.headers.get("origin");
  if (!origin || !ORIGINS.includes(origin)) return out(req, 403, { error: "origin" });

  let body; try { body = await req.json(); } catch { return out(req, 400, { error: "json" }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return out(req, 400, { error: "json" });
  const dev = String(req.headers.get("x-diet-dev") || "").replace(/[^a-z0-9]/gi, "").slice(0, 40);
  const ip = String(req.headers.get("x-nf-client-connection-ip") || "x").replace(/[^0-9a-f.:]/gi, "").slice(0, 45);
  const per = +(Netlify.env.get("PER_DEV") || 2), perIp = +(Netlify.env.get("PER_IP") || 6);
  const cap = +(Netlify.env.get("DAILY_CAP") || 40), labCap = +(Netlify.env.get("LAB_CAP") || 30);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date()); // יום לפי שעון ישראל, כולל שעון קיץ
  const store = getStore({ name: "diet-ai-usage", consistency: "strong" });
  const n = async (k) => +(await store.get(k)) || 0;
  const labs = body.kind === "labs" || body.kind === "watch"; // בדיקות דם וצילומי שעון לא נספרים ב-2 הצילומים, אבל יש להם מכסה משלהם לכל מכשיר
  const freeDev = body.kind === "watch" ? 4 : 6;
  const kD = labs ? `${day}/${body.kind}/d/${dev || "none"}` : `${day}/d/${dev || "none"}`, kI = labs ? `${day}/${body.kind}/i/${ip}` : `${day}/i/${ip}`, kG = `${day}/${labs ? body.kind : "all"}`;
  const [uD, uI, uG] = await Promise.all([n(kD), n(kI), n(kG)]);
  const left = Math.max(0, per - uD);
  if (body.ping) return out(req, 200, { ok: true, left, per });
  const { system, parts } = body;
  if (!Array.isArray(parts) || !parts.length || parts.length > 8) return out(req, 400, { error: "parts" });
  if (!dev) return out(req, 400, { error: "dev" });
  // רק טקסט ותמונות, בגודל סביר: השרת לא משמש כצינור כללי
  const okPart = (p) => p && typeof p === "object" && (typeof p.text === "string" ? p.text.length <= 20000 && Object.keys(p).length === 1
    : p.inline_data && /^(image\/(jpeg|png|webp|heic|heif)|application\/pdf)$/.test(p.inline_data.mime_type) && typeof p.inline_data.data === "string" && p.inline_data.data.length <= 7e6 && Object.keys(p).length === 1);
  if (!parts.every(okPart)) return out(req, 400, { error: "parts" });
  if (labs) {
    if (uD >= freeDev || uI >= freeDev * 3) return out(req, 429, { error: "dev_limit", left: 0, per: freeDev, message: "הגעת למכסה היומית של הקריאות האלה. אפשר להזין ידנית, ומחר זה מתאפס." });
    if (uG >= labCap) return out(req, 429, { error: "cap", message: "הגענו לתקרה היומית לקריאת בדיקות. אפשר להזין ידנית, ומחר זה מתאפס." });
  } else {
    if (uD >= per || uI >= perIp) return out(req, 429, { error: "dev_limit", left: 0, per, message: `השתמשת ב-${per} הצילומים של היום. אפשר להוסיף ידנית, ומחר מתחילים מחדש.` });
    if (uG >= cap) return out(req, 429, { error: "cap", message: "הגענו לתקרת הצילומים היומית. אפשר להוסיף ידנית, ומחר זה מתאפס." });
  }
  await Promise.all(labs ? [store.set(kD, String(uD + 1)), store.set(kI, String(uI + 1)), store.set(kG, String(uG + 1))] : [store.set(kD, String(uD + 1)), store.set(kI, String(uI + 1)), store.set(kG, String(uG + 1))]);

  const payload = JSON.stringify({
    system_instruction: { parts: [{ text: String(system || "").slice(0, 8000) }] },
    contents: [{ role: "user", parts }],
    generationConfig: { responseMimeType: "application/json", temperature: 0.2, maxOutputTokens: 8000, thinkingConfig: { thinkingBudget: 0 } },
  });
  let last = { status: 502, message: "" };
  for (const model of MODELS) {
    let r; try {
      r = await fetch(`${GEMU}models/${model}:generateContent`, { method: "POST", headers: { "x-goog-api-key": key, "content-type": "application/json" }, body: payload });
    } catch { last = { status: 502, message: "אין חיבור ל-Gemini." }; continue; }
    if (r.ok) {
      let j; try { j = await r.json(); } catch { last = { status: 502, message: "" }; break; }
      const cd = (j.candidates || [])[0];
      const text = cd && cd.content ? (cd.content.parts || []).map((p) => p.text || "").join("") : "";
      return out(req, 200, { text, left: labs ? left : Math.max(0, left - 1), per });
    }
    let m = ""; try { m = (await r.json()).error.message || ""; } catch {}
    last = { status: r.status, message: m.slice(0, 160) };
    if (r.status !== 404) break; // 404 = הדגם לא קיים למפתח הזה, מנסים את הבא
  }
  // נכשל: מחזירים את הצילום למונה
  try { const dec = async (k) => store.set(k, String(Math.max(0, (await n(k)) - 1))); await Promise.all([kD, kI, kG].map(dec)); } catch {}
  const st = last.status === 429 ? 429 : last.status === 401 || last.status === 403 || /API key/i.test(last.message) ? 503 : 502;
  return out(req, st, { error: st === 429 ? "quota" : st === 503 ? "key" : "upstream", message: st === 429 ? "מכסת ה-Gemini נגמרה לרגע. אפשר לנסות שוב בעוד דקה." : st === 503 ? "מפתח ה-Gemini שבשרת לא תקין." : "שגיאה מ-Gemini: " + last.message });
};

export const config = { path: "/ai", rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 12 } };
