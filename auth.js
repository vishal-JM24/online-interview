// ============================================================
//  auth.js  —  Login & Signup logic
//  LOGIN:  email + password only (unchanged)
//  SIGNUP: email + password → OTP verification → account created
// ============================================================

// ── Tab switching ─────────────────────────────────────────────
function showTab(tab) {
  const isLogin = tab === "login";
  document.getElementById("tabLogin").classList.toggle("tab-btn--active", isLogin);
  document.getElementById("tabSignup").classList.toggle("tab-btn--active", !isLogin);
  document.getElementById("loginForm").style.display  = isLogin ? "block" : "none";
  document.getElementById("signupForm").style.display = isLogin ? "none"  : "block";
  // Always hide OTP step when switching tabs
  showSignupStep("fields");
  clearErrors();
}

// ── Error / loading helpers ───────────────────────────────────
function showError(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.classList.add("show");
}
function clearErrors() {
  document.querySelectorAll(".error-msg").forEach(e => {
    e.textContent = "";
    e.classList.remove("show");
  });
}
function setLoading(btnId, loading, text) {
  const btn = document.getElementById(btnId);
  btn.disabled      = loading;
  btn.style.opacity = loading ? "0.65" : "1";
  if (text) {
    btn.querySelector("span:first-child").textContent = text;
  }
}

// ── Signup step switcher ──────────────────────────────────────
// "fields" = name/email/password form
// "otp"    = OTP entry step
function showSignupStep(step) {
  document.getElementById("signupFields").style.display = step === "fields" ? "block" : "none";
  document.getElementById("signupOTPStep").style.display = step === "otp"   ? "block" : "none";
}

// Pending email stored here between steps
let _pendingSignupEmail = "";

// ── STEP 1: Validate + request OTP ───────────────────────────
async function doSignup(e) {
  e.preventDefault();
  clearErrors();

  const name     = document.getElementById("signupName").value.trim();
  const email    = document.getElementById("signupEmail").value.trim().toLowerCase();
  const password = document.getElementById("signupPassword").value;

  if (!name || !email || !password) {
    showError("signupError", "Please fill in all fields.");
    return;
  }
  if (password.length < 6) {
    showError("signupError", "Password must be at least 6 characters.");
    return;
  }

  setLoading("signupBtn", true, "Sending code...");

  try {
    const res  = await fetch("/api/signup/send-otp", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ name, email, password }),
    });
    const data = await res.json();

    if (!res.ok) {
      showError("signupError", data.error || "Failed to send code.");
      return;
    }

    // Success — move to OTP step
    _pendingSignupEmail = email;
    document.getElementById("otpEmailDisplay").textContent = email;
    showSignupStep("otp");
    startOTPCountdown();
    // Focus first OTP box
    setTimeout(() => {
      const first = document.querySelector(".otp-digit");
      if (first) first.focus();
    }, 100);

  } catch (err) {
    showError("signupError", "Network error. Make sure the server is running.");
  } finally {
    setLoading("signupBtn", false, "Send Verification Code");
  }
}

// ── STEP 2: Verify OTP ────────────────────────────────────────
async function doVerifyOTP(e) {
  e.preventDefault();
  clearErrors();

  const otp = getOTPValue();
  if (otp.length < 6) {
    showError("otpError", "Please enter all 6 digits of your code.");
    return;
  }

  setLoading("verifyOTPBtn", true, "Verifying...");

  try {
    const res  = await fetch("/api/signup/verify-otp", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ email: _pendingSignupEmail, otp }),
    });
    const data = await res.json();

    if (!res.ok) {
      showError("otpError", data.error || "Verification failed.");
      // Shake the OTP boxes
      document.getElementById("otpBoxes").classList.add("otp-shake");
      setTimeout(() => document.getElementById("otpBoxes").classList.remove("otp-shake"), 600);
      return;
    }

    // Account created — save session and go to dashboard
    sessionStorage.setItem("user", JSON.stringify(data.user));
    window.location.href = "dashboard.html";

  } catch (err) {
    showError("otpError", "Network error. Please try again.");
  } finally {
    setLoading("verifyOTPBtn", false, "Verify & Create Account");
  }
}

// ── Resend OTP ────────────────────────────────────────────────
async function resendOTP() {
  clearErrors();
  const resendBtn = document.getElementById("resendBtn");
  resendBtn.disabled = true;
  resendBtn.textContent = "Sending...";

  try {
    const res  = await fetch("/api/signup/resend-otp", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ email: _pendingSignupEmail }),
    });
    const data = await res.json();

    if (res.ok) {
      clearOTPBoxes();
      startOTPCountdown();
      showError("otpError", ""); // clear
      // Show brief success note
      const note = document.getElementById("resendNote");
      note.textContent = "✓ New code sent!";
      note.style.color = "var(--accent-green)";
      setTimeout(() => { note.textContent = ""; }, 3000);
    } else {
      showError("otpError", data.error || "Failed to resend.");
    }
  } catch {
    showError("otpError", "Network error.");
  } finally {
    // Disable resend for 30s
    setTimeout(() => {
      resendBtn.disabled = false;
      resendBtn.textContent = "Resend code";
    }, 30000);
  }
}

// ── Go back to signup fields ──────────────────────────────────
function backToSignup() {
  clearErrors();
  clearOTPBoxes();
  showSignupStep("fields");
}

// ── OTP box helpers ───────────────────────────────────────────
function getOTPValue() {
  return Array.from(document.querySelectorAll(".otp-digit"))
    .map(i => i.value).join("");
}
function clearOTPBoxes() {
  document.querySelectorAll(".otp-digit").forEach(i => i.value = "");
  const first = document.querySelector(".otp-digit");
  if (first) first.focus();
}

// ── OTP countdown timer ───────────────────────────────────────
let _countdownInterval = null;
function startOTPCountdown() {
  clearInterval(_countdownInterval);
  let secs = 10 * 60; // 10 minutes
  const el = document.getElementById("otpCountdown");
  const update = () => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    el.textContent = `${m}:${s < 10 ? "0" : ""}${s}`;
    if (secs <= 0) {
      clearInterval(_countdownInterval);
      el.textContent = "Expired";
      el.style.color = "var(--accent-pink)";
    }
    secs--;
  };
  update();
  _countdownInterval = setInterval(update, 1000);
}

// ── OTP digit input navigation ────────────────────────────────
function initOTPInputs() {
  const inputs = document.querySelectorAll(".otp-digit");
  inputs.forEach((inp, idx) => {
    inp.addEventListener("input", () => {
      inp.value = inp.value.replace(/\D/g, "").slice(-1);
      if (inp.value && idx < inputs.length - 1) inputs[idx + 1].focus();
    });
    inp.addEventListener("keydown", e => {
      if (e.key === "Backspace" && !inp.value && idx > 0) inputs[idx - 1].focus();
      if (e.key === "ArrowLeft"  && idx > 0) inputs[idx - 1].focus();
      if (e.key === "ArrowRight" && idx < inputs.length - 1) inputs[idx + 1].focus();
    });
    inp.addEventListener("paste", e => {
      e.preventDefault();
      const pasted = (e.clipboardData || window.clipboardData)
        .getData("text").replace(/\D/g, "").slice(0, 6);
      inputs.forEach((box, i) => { box.value = pasted[i] || ""; });
      const last = Math.min(pasted.length, inputs.length - 1);
      inputs[last].focus();
    });
  });
}

// ── LOGIN — email + password, completely unchanged ────────────
async function doLogin(e) {
  e.preventDefault();
  clearErrors();

  const email    = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;

  if (!email || !password) {
    showError("loginError", "Please fill in all fields.");
    return;
  }

  setLoading("loginBtn", true, "Logging in...");

  try {
    const res  = await fetch("/api/login", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ email, password }),
    });
    const data = await res.json();

    if (!res.ok) {
      showError("loginError", data.error || "Login failed.");
      return;
    }

    sessionStorage.setItem("user", JSON.stringify(data.user));
    window.location.href = "dashboard.html";
  } catch (err) {
    showError("loginError", "Network error. Make sure the server is running.");
  } finally {
    setLoading("loginBtn", false, "Login to Dashboard");
  }
}

// ── Init ──────────────────────────────────────────────────────
window.addEventListener("DOMContentLoaded", () => {
  const user = sessionStorage.getItem("user");
  if (user) { window.location.href = "dashboard.html"; return; }
  initOTPInputs();
  showSignupStep("fields");
});