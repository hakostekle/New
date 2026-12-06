// GET /api/imagekit-auth  (Authorization: Bearer <Firebase ID token>)  ->  { token, expire, signature }
// Vercel serverless function; file must live at api/imagekit-auth.js
// Needs env var IMAGEKIT_PRIVATE_KEY. Optional: FIREBASE_API_KEY.
const crypto = require("crypto");

const DEFAULT_FIREBASE_API_KEY = "AIzaSyBFbhJ4znvAv-Lg0VL5l_JrVmVNQZJbgik";

async function verifyFirebaseToken(idToken) {
  const apiKey = process.env.FIREBASE_API_KEY || DEFAULT_FIREBASE_API_KEY;
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
  if (!r.ok) return false;
  const data = await r.json().catch(() => ({}));
  return Array.isArray(data.users) && data.users.length > 0;
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  if (!privateKey) return res.status(500).json({ error: "IMAGEKIT_PRIVATE_KEY is not set in Vercel environment variables." });

  const auth = req.headers.authorization || "";
  const idToken = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!idToken) return res.status(401).json({ error: "Please sign in before uploading." });

  try {
    if (!(await verifyFirebaseToken(idToken))) return res.status(401).json({ error: "Your session is not valid. Please sign in again." });
  } catch {
    return res.status(502).json({ error: "Could not verify your session." });
  }

  const token = crypto.randomUUID();
  const expire = Math.floor(Date.now() / 1000) + 30 * 60;
  const signature = crypto.createHmac("sha1", privateKey).update(token + expire).digest("hex");
  return res.status(200).json({ token, expire, signature });
};
