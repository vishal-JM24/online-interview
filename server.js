require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const crypto = require("crypto");
const nodemailer = require("nodemailer");
const admin = require("firebase-admin");

// ── Firebase Init ────────────────────────────────────────────
let db = null;
try {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId:   process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey:  process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    }),
  });
  db = admin.firestore();
  console.log("🔥 Firebase connected!");
} catch (e) {
  console.warn("⚠️  Firebase not configured — using in-memory storage.");
}

// ── In-memory stores ─────────────────────────────────────────
const memUsers = {};
const otpStore = {};   // email → { otp, expiresAt, pendingUser }

const { getRandomQuestions } = require("./questions");
const { evaluateAnswer }     = require("./aiEvaluation");

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.static(path.join(__dirname, "../frontend")));

// ── Nodemailer transporter ───────────────────────────────────
const transporter = nodemailer.createTransport({
  host:   process.env.EMAIL_HOST   || "smtp.gmail.com",
  port:   parseInt(process.env.EMAIL_PORT || "587"),
  secure: process.env.EMAIL_SECURE === "true",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// ── DB Helpers ───────────────────────────────────────────────
async function getUser(email) {
  if (db) {
    const doc = await db.collection("users").doc(email).get();
    return doc.exists ? doc.data() : null;
  }
  return memUsers[email] || null;
}

async function setUser(email, data) {
  if (db) {
    await db.collection("users").doc(email).set(data, { merge: true });
  } else {
    memUsers[email] = { ...(memUsers[email] || {}), ...data };
  }
}

async function addSession(email, session) {
  if (db) {
    await db.collection("users").doc(email).collection("sessions").add(session);
  } else {
    if (!memUsers[email]) return;
    memUsers[email].sessions = memUsers[email].sessions || [];
    memUsers[email].sessions.push(session);
  }
}

async function getSessions(email) {
  if (db) {
    const snap = await db.collection("users").doc(email)
      .collection("sessions").orderBy("date", "desc").limit(50).get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }
  return (memUsers[email]?.sessions || []).slice().reverse().slice(0, 50);
}

// ── OTP Helpers ──────────────────────────────────────────────
function generateOTP() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function sendOTPEmail(toEmail, otp, name) {
  const html = `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#080b12;font-family:'Segoe UI',Arial,sans-serif;">
  <div style="max-width:520px;margin:40px auto;background:#0d1017;border:1px solid #1e2535;border-radius:20px;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#4f8ef7,#22d3a5);padding:28px;text-align:center;">
      <span style="font-size:20px;font-weight:900;color:#fff;letter-spacing:-0.5px;">InterviewAI</span>
    </div>
    <div style="padding:40px 36px;">
      <h2 style="color:#e8eaf2;font-size:22px;font-weight:800;margin:0 0 10px;">Verify your email address</h2>
      <p style="color:#6b7494;font-size:15px;line-height:1.6;margin:0 0 28px;">
        Hi <strong style="color:#e8eaf2;">${name}</strong>! Enter the code below to complete your signup.
        This code expires in <strong style="color:#4f8ef7;">10 minutes</strong>.
      </p>
      <div style="background:#111520;border:2px solid #263048;border-radius:14px;padding:32px;text-align:center;margin-bottom:28px;">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1.5px;color:#6b7494;margin-bottom:16px;">Your verification code</div>
        <div style="font-size:56px;font-weight:900;letter-spacing:14px;color:#4f8ef7;font-family:'Courier New',monospace;line-height:1;">${otp}</div>
      </div>
      <p style="color:#3d4561;font-size:13px;text-align:center;line-height:1.5;margin:0;">
        Didn't sign up? You can safely ignore this email.
      </p>
    </div>
    <div style="padding:16px 36px;border-top:1px solid #1e2535;text-align:center;">
      <span style="color:#3d4561;font-size:12px;">© 2025 InterviewAI — AI-powered mock interviews</span>
    </div>
  </div>
</body>
</html>`;

  await transporter.sendMail({
    from:    `"InterviewAI" <${process.env.EMAIL_USER}>`,
    to:      toEmail,
    subject: `${otp} — Your InterviewAI signup code`,
    html,
  });
}

// ════════════════════════════════════════════════════════════
//  SIGNUP — 2-step with OTP verification
// ════════════════════════════════════════════════════════════

// Step 1: validate + send OTP
app.post("/api/signup/send-otp", async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password)
    return res.status(400).json({ error: "All fields are required." });
  if (!email.includes("@"))
    return res.status(400).json({ error: "Invalid email address." });
  if (password.length < 6)
    return res.status(400).json({ error: "Password must be at least 6 characters." });

  const existing = await getUser(email);
  if (existing)
    return res.status(409).json({ error: "This account already exists. Please login instead." });

  const otp = generateOTP();
  otpStore[email] = {
    otp,
    expiresAt: Date.now() + 10 * 60 * 1000,
    pendingUser: { name, email, password },
  };

  if (process.env.NODE_ENV !== "production") {
    console.log(`\n📧 OTP for ${email}: ${otp}\n`);
  }

  try {
    await sendOTPEmail(email, otp, name);
    console.log(`✉️  OTP sent to ${email}`);
    res.json({ success: true, message: `Verification code sent to ${email}. Valid for 10 minutes.` });
  } catch (err) {
    console.error("Email send failed:", err.message);
    if (process.env.NODE_ENV !== "production") {
      // Dev mode: succeed anyway — OTP is in console
      res.json({ success: true, message: `Dev mode: OTP printed in server console.` });
    } else {
      res.status(500).json({ error: "Failed to send verification email. Please try again." });
    }
  }
});

// Step 2: verify OTP → create account
app.post("/api/signup/verify-otp", async (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp)
    return res.status(400).json({ error: "Email and OTP are required." });

  const record = otpStore[email];
  if (!record)
    return res.status(400).json({ error: "No pending verification found. Please sign up again." });

  if (Date.now() > record.expiresAt) {
    delete otpStore[email];
    return res.status(400).json({ error: "OTP has expired. Please sign up again." });
  }

  if (otp.trim() !== record.otp)
    return res.status(400).json({ error: "Incorrect code. Please try again." });

  const { name, password } = record.pendingUser;
  try {
    await setUser(email, {
      name, password, email,
      verified:  true,
      createdAt: new Date().toISOString(),
    });
    delete otpStore[email];
    console.log(`✅ New verified account: ${email}`);
    res.json({ success: true, user: { name, email } });
  } catch (err) {
    console.error("Account creation error:", err);
    res.status(500).json({ error: "Account creation failed. Please try again." });
  }
});

// Resend OTP
app.post("/api/signup/resend-otp", async (req, res) => {
  const { email } = req.body;
  const record = otpStore[email];

  if (!record)
    return res.status(400).json({ error: "No pending signup. Please start signup again." });

  const newOTP     = generateOTP();
  record.otp       = newOTP;
  record.expiresAt = Date.now() + 10 * 60 * 1000;

  if (process.env.NODE_ENV !== "production") {
    console.log(`\n📧 Resent OTP for ${email}: ${newOTP}\n`);
  }

  try {
    await sendOTPEmail(email, newOTP, record.pendingUser.name);
    res.json({ success: true, message: "New code sent." });
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      res.json({ success: true, message: "Dev mode: OTP in server console." });
    } else {
      res.status(500).json({ error: "Failed to resend email." });
    }
  }
});

// ════════════════════════════════════════════════════════════
//  LOGIN — unchanged (email + password only)
// ════════════════════════════════════════════════════════════
app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ error: "Email and password required." });

  const user = await getUser(email);
  if (!user)
    return res.status(404).json({ error: "Account not found. Please sign up first." });
  if (user.password !== password)
    return res.status(401).json({ error: "Incorrect password. Try again." });

  const sessions = await getSessions(email);
  console.log(`🔑 Login: ${email}`);
  res.json({ success: true, user: { name: user.name, email, sessions } });
});

// ════════════════════════════════════════════════════════════
//  EXISTING ROUTES — all unchanged
// ════════════════════════════════════════════════════════════

app.get("/api/questions/:type", (req, res) => {
  const { type } = req.params;
  const count = parseInt(req.query.count) || 3;
  if (!["hr", "technical"].includes(type))
    return res.status(400).json({ error: "Type must be hr or technical." });
  res.json({ questions: getRandomQuestions(type, Math.min(count, 5)) });
});

app.post("/api/evaluate", async (req, res) => {
  const { question, answer, type, email, answerMode } = req.body;
  if (!question || !answer || !type)
    return res.status(400).json({ error: "question, answer, and type are required." });
  if (answer.trim().length < 3)
    return res.status(400).json({ error: "Answer is too short." });

  console.log(`🤖 Evaluating [${type}]: "${question.substring(0, 40)}..."`);

  try {
    const result = await evaluateAnswer(question, answer, type);

    if (email) {
      await addSession(email, {
        date:       new Date().toISOString(),
        type,
        question,
        answer,
        answerMode: answerMode || "text",
        score:      result.overall,
        verdict:    result.verdict,
        metrics: {
          grammar:    result.grammar,
          confidence: result.confidence,
          relevance:  result.relevance,
          clarity:    result.clarity,
          ...(type === "hr"
            ? { fluency: result.stammering_score }
            : { technical_depth: result.technical_depth, tech_terms: result.technical_words_used }),
        },
        strengths:         result.strengths    || [],
        improvements:      result.improvements || [],
        model_answer_hint: result.model_answer_hint || "",
      });
    }

    res.json(result);
  } catch (err) {
    console.error("Evaluation error:", err);
    res.status(500).json({ error: "Evaluation failed. Please try again." });
  }
});

app.get("/api/sessions/:email", async (req, res) => {
  try {
    const sessions = await getSessions(decodeURIComponent(req.params.email));
    res.json({ sessions });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Could not fetch sessions." });
  }
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/index.html"));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🚀 Server running on http://localhost:${PORT}`);
  console.log(`🔑 Anthropic key: ${process.env.ANTHROPIC_API_KEY ? "✅ Loaded" : "❌ Missing"}`);
  console.log(`🔥 Firebase: ${db ? "✅ Connected" : "⚠️  In-memory mode"}`);
  console.log(`✉️  Email: ${process.env.EMAIL_USER ? "✅ " + process.env.EMAIL_USER : "⚠️  Not set — OTP shown in console"}\n`);
});