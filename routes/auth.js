// routes/auth.js
const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const { getDb } = require("../DB");

// ENV
const {
  JWT_SECRET = "dev_secret_key",                // set in .env for prod!
  JWT_EXPIRES_IN = "2h",
  JWT_ISS = "habed-api",
  JWT_AUD = "habed-spa",
  NODE_ENV = "development",
  ALLOW_DEFAULT_ADMIN = "true",                 // set to "false" in prod
  DEFAULT_ADMIN_EMAIL = "admin@habedarabia.com",  // set in .env
  DEFAULT_ADMIN_PASSWORD = "",             // set in .env (only for dev)
} = process.env;

// Helper to standardize response
function buildAuthResponse(user, token) {
  return {
    user: {
      email: user.email,
      displayName: user.displayName || user.name || "Admin User",
      name: user.name || "Admin User",
      photoURL: user.photoURL || "assets/images/avatars/profile.jpg",
      role: user.role || "admin",
    },
    access_token: token,
  };
}

// Issue JWT
function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
    issuer: JWT_ISS,
    audience: JWT_AUD,
  });
}

// Try DB login
async function tryDbLogin(email, password) {
  const db = getDb();
  const [rows] = await db.query(`SELECT * FROM users WHERE email = ? LIMIT 1`, [email]);
  if (!rows.length) return null;

  const u = rows[0];
  const ok = await bcrypt.compare(password, u.passwordHash);
  if (!ok) return null;

  return {
    email: u.email,
    name: u.name,
    role: u.role || "user",
    displayName: u.name || u.email,
    photoURL: "assets/images/avatars/profile.jpg",
    id: u.id,
  };
}

// Check if there are any users
async function hasAnyUsers() {
  const db = getDb();
  const [rows] = await db.query(`SELECT id FROM users LIMIT 1`);
  return rows.length > 0;
}

// Optional: seed admin user (only if none exist, and allowed)
async function seedDefaultAdminIfEmpty() {
  if (NODE_ENV === "production") return; // never seed in prod
  if (ALLOW_DEFAULT_ADMIN !== "true") return;

  const any = await hasAnyUsers();
  if (any) return;

  const db = getDb();
  const hash = await bcrypt.hash(DEFAULT_ADMIN_PASSWORD, 10);
  const id = require("crypto").randomBytes(12).toString("hex");
  await db.query(
    `INSERT INTO users (id, email, passwordHash, name, role) VALUES (?, ?, ?, ?, ?)`,
    [id, DEFAULT_ADMIN_EMAIL, hash, "Admin User", "admin"]
  );
  console.log("[auth] Seeded default admin:", DEFAULT_ADMIN_EMAIL);
}

// POST /api/auth/sign-in
router.post("/sign-in", async (req, res) => {
  const { email, password } = req.body || {};

  try {
    // Ensure a dev admin exists locally if allowed and table empty
    await seedDefaultAdminIfEmpty();

    // Try DB first
    const dbUser = await tryDbLogin(email, password);
    if (dbUser) {
      const token = signToken({
        sub: dbUser.id || dbUser.email,
        email: dbUser.email,
        role: dbUser.role,
      });
      return res.json(buildAuthResponse(dbUser, token));
    }

    // As a last resort ONLY in dev, allow the legacy hardcoded admin
    const devDefaultAllowed =
      NODE_ENV !== "production" && ALLOW_DEFAULT_ADMIN === "true";

    if (
      devDefaultAllowed &&
      email === DEFAULT_ADMIN_EMAIL &&
      password === DEFAULT_ADMIN_PASSWORD
    ) {
      const user = {
        email,
        displayName: "Admin User",
        name: "Admin User",
        photoURL: "assets/images/avatars/profile.jpg",
        role: "admin",
      };
      const token = signToken({
        sub: email,
        email,
        role: "admin",
      });
      return res.json(buildAuthResponse(user, token));
    }

    return res.status(401).json({ error: "Invalid email or password" });
  } catch (err) {
    console.error("Sign-in error:", err);
    return res.status(500).json({ error: "Login failed" });
  }
});

module.exports = router;
