// גיבוי בענן עם קוד אישי ל"דיאטה.סוף".
// הטלפון מצפין את כל המידע עם הקוד האישי לפני השליחה (AES-GCM). השרת שומר רק "כספת סגורה":
// אין לו את הקוד, ולכן הוא לא יכול לקרוא את המידע. המזהה הוא גיבוב (hash) של הקוד, לא הקוד עצמו.
import { getStore } from "@netlify/blobs";

const ORIGINS = ["https://rotemshaer-hash.github.io"];
const MAX = 3 * 1024 * 1024; // עד 3MB לגיבוי
const WRITES_PER_DAY = 300; // לכל מזהה
const NEW_PER_IP = 10; // כמה גיבויים חדשים אפשר ליצור ביום מכתובת אחת

const cors = (req) => {
  const o = req.headers.get("origin") || "";
  return {
    "access-control-allow-origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "86400",
    vary: "origin",
  };
};
const out = (req, status, body) => Response.json(body, { status, headers: cors(req) });

export default async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return out(req, 405, { error: "method" });
  const origin = req.headers.get("origin");
  if (!origin || !ORIGINS.includes(origin)) return out(req, 403, { error: "origin" });
  const len = +(req.headers.get("content-length") || 0);
  if (len > MAX + 4096) return out(req, 413, { error: "size" });

  let b; try { b = await req.json(); } catch { return out(req, 400, { error: "json" }); }
  if (!b || typeof b !== "object" || Array.isArray(b)) return out(req, 400, { error: "json" });
  const id = String(b.id || "");
  if (!/^[0-9a-f]{64}$/.test(id)) return out(req, 400, { error: "id" });
  const vault = getStore({ name: "diet-vault", consistency: "strong" });
  const meta = getStore({ name: "diet-vault-use", consistency: "strong" });
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());

  if (b.op === "get") {
    const v = await vault.get(id, { type: "json" });
    return v ? out(req, 200, { iv: v.iv, data: v.data, t: v.t }) : out(req, 404, { error: "none" });
  }
  if (b.op === "del") {
    await vault.delete(id);
    return out(req, 200, { ok: true });
  }
  if (b.op === "put") {
    const iv = String(b.iv || ""), data = String(b.data || "");
    if (!/^[A-Za-z0-9+/=]{16,32}$/.test(iv) || !/^[A-Za-z0-9+/=]+$/.test(data) || data.length > MAX) return out(req, 400, { error: "data" });
    const kW = `${day}/w/${id}`, w = +(await meta.get(kW)) || 0;
    if (w >= WRITES_PER_DAY) return out(req, 429, { error: "limit" });
    const exists = !!(await vault.getMetadata(id));
    if (!exists) {
      const ip = String(req.headers.get("x-nf-client-connection-ip") || "x").replace(/[^0-9a-f.:]/gi, "").slice(0, 45);
      const kI = `${day}/new/${ip}`, n = +(await meta.get(kI)) || 0;
      if (n >= NEW_PER_IP) return out(req, 429, { error: "limit" });
      await meta.set(kI, String(n + 1));
    }
    const t = Date.now();
    await vault.setJSON(id, { iv, data, t });
    await meta.set(kW, String(w + 1));
    return out(req, 200, { ok: true, t });
  }
  return out(req, 400, { error: "op" });
};

export const config = { path: "/sync", rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 30 } };
