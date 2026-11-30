import express from "express";
import crypto from "crypto";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

app.use(express.json());

// Server-side admin passcode state (hashed in memory; overrides via process.env.ADMIN_SETUP_PASSCODE)
let claimedAdminHash = null;
let claimedAdminSalt = null;
const adminSessions = new Map();

function hashPasscode(passcode, salt) {
  return crypto.scryptSync(passcode, salt, 64).toString("hex");
}

function timingSafeMatch(a, b) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function issueAdminToken() {
  const token = crypto.randomBytes(32).toString("hex");
  adminSessions.set(token, { createdAt: Date.now() });
  return token;
}

app.get("/api/firebase-config", (_req, res) => {
  res.json({
    apiKey: process.env.FIREBASE_API_KEY || "",
    authDomain: process.env.FIREBASE_AUTH_DOMAIN || "",
    projectId: process.env.FIREBASE_PROJECT_ID || "",
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || "",
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || "",
    appId: process.env.FIREBASE_APP_ID || "",
    measurementId: process.env.FIREBASE_MEASUREMENT_ID || ""
  });
});

app.get("/api/admin/status", (_req, res) => {
  const envConfigured = Boolean((process.env.ADMIN_SETUP_PASSCODE || "").trim());
  const claimed = Boolean(claimedAdminHash);
  res.json({
    configured: envConfigured || claimed,
    needsFirstRunSetup: !envConfigured && !claimed
  });
});

app.post("/api/admin/claim", (req, res) => {
  const envPasscode = (process.env.ADMIN_SETUP_PASSCODE || "").trim();
  if (envPasscode || claimedAdminHash) {
    return res.status(409).json({ error: "Admin passcode is already configured." });
  }
  const passcode = String(req.body?.passcode || "").trim();
  if (passcode.length < 6) {
    return res.status(400).json({ error: "Admin passcode must be at least 6 characters." });
  }
  claimedAdminSalt = crypto.randomBytes(16).toString("hex");
  claimedAdminHash = hashPasscode(passcode, claimedAdminSalt);
  const token = issueAdminToken();
  return res.json({ ok: true, token });
});

app.post("/api/admin/verify", (req, res) => {
  const passcode = String(req.body?.passcode || "").trim();
  const envPasscode = (process.env.ADMIN_SETUP_PASSCODE || "").trim();

  if (envPasscode) {
    const valid = timingSafeMatch(
      crypto.createHash("sha256").update(passcode).digest(),
      crypto.createHash("sha256").update(envPasscode).digest()
    );
    if (!valid) {
      return res.status(401).json({ error: "Invalid administrator passcode." });
    }
    return res.json({ ok: true, token: issueAdminToken() });
  }

  if (!claimedAdminHash || !claimedAdminSalt) {
    return res.status(400).json({ error: "Admin passcode has not been set up yet." });
  }

  const candidate = hashPasscode(passcode, claimedAdminSalt);
  if (!timingSafeMatch(candidate, claimedAdminHash)) {
    return res.status(401).json({ error: "Invalid administrator passcode." });
  }
  return res.json({ ok: true, token: issueAdminToken() });
});

app.get("/api/admin/session", (req, res) => {
  const authHeader = String(req.headers.authorization || "");
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token || !adminSessions.has(token)) {
    return res.status(401).json({ authorized: false });
  }
  return res.json({ authorized: true });
});

app.use(express.static(__dirname));

app.get("/", (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, HOST, () => {
  console.log(`GiveWithPurpose running at http://${HOST}:${PORT}`);
});
