// ============================================================
//  result.js  –  Result page rendering
// ============================================================

const METRIC_COLORS = {
  grammar:         { color: "#4f8ef7", label: "Grammar" },
  confidence:      { color: "#f75fad", label: "Confidence" },
  relevance:       { color: "#22d3a5", label: "Relevance" },
  clarity:         { color: "#f5a623", label: "Clarity" },
  stammering_score:{ color: "#a78bfa", label: "Fluency" },
  technical_depth: { color: "#a78bfa", label: "Technical Depth" },
};

const VERDICT_DATA = {
  "Excellent": { emoji: "🏆", color: "#22d3a5", sub: "Outstanding answer! You nailed it." },
  "Good":      { emoji: "🎯", color: "#4f8ef7", sub: "Solid answer with room for small improvements." },
  "Average":   { emoji: "📈", color: "#f5a623", sub: "Decent attempt — focus on the feedback below." },
  "Needs Work":{ emoji: "💪", color: "#f75fad", sub: "Keep practicing. Every session makes you better." },
};

window.addEventListener("DOMContentLoaded", () => {
  const stored = sessionStorage.getItem("lastResult");
  if (!stored) { window.location.href = "dashboard.html"; return; }

  const result = JSON.parse(stored);
  renderResult(result);

  // Update next button
  const questions    = JSON.parse(sessionStorage.getItem("interviewQuestions") || "[]");
  const currentIndex = parseInt(sessionStorage.getItem("interviewIndex") || "0");
  const isLast       = currentIndex >= questions.length - 1;

  const nextBtn = document.getElementById("nextBtn");
  nextBtn.textContent = isLast ? "🏠 Finish Session" : "Next Question →";
});

function renderResult(result) {
  const verdict = VERDICT_DATA[result.verdict] || VERDICT_DATA["Average"];

  // Verdict banner
  document.getElementById("verdictEmoji").textContent = verdict.emoji;
  document.getElementById("verdictTitle").textContent = result.verdict + " Answer!";
  document.getElementById("verdictSub").textContent   = verdict.sub;

  // Score ring animation
  setTimeout(() => {
    const circumference = 326.7; // 2 * π * 52
    const offset = circumference - (result.overall / 100) * circumference;
    const ring   = document.getElementById("ringFill");
    ring.style.strokeDashoffset = offset;
    ring.style.stroke = verdict.color;

    // Animate counter
    animateCounter("ringScore", 0, result.overall, 1200);
  }, 100);

  // Add SVG gradient
  const svg = document.querySelector(".score-ring");
  svg.insertAdjacentHTML("afterbegin", `
    <defs>
      <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%"   stop-color="#4f8ef7"/>
        <stop offset="100%" stop-color="#22d3a5"/>
      </linearGradient>
    </defs>
  `);

  // Metrics
  const metricKeys    = ["grammar", "confidence", "relevance", "clarity"];
  const extraKey      = result.stammering_score !== undefined ? "stammering_score" : "technical_depth";
  const displayKeys   = [...metricKeys, extraKey].filter(k => result[k] !== undefined);

  const grid = document.getElementById("metricsGrid");
  grid.innerHTML = displayKeys.map((key, i) => {
    const cfg   = METRIC_COLORS[key] || { color: "#4f8ef7", label: key };
    const val   = result[key] || 0;
    const pct   = (val / 10) * 100;
    return `
      <div class="metric-card" style="animation-delay:${i * 0.08}s">
        <div class="metric-name">${cfg.label}</div>
        <div class="metric-bar-track">
          <div class="metric-bar-fill" id="bar-${key}"
               style="background:${cfg.color};width:0%"></div>
        </div>
        <div class="metric-value" style="color:${cfg.color}">
          <span id="mval-${key}">0</span><span class="metric-max"> / 10</span>
        </div>
      </div>
    `;
  }).join("");

  // Animate metric bars after a short delay
  setTimeout(() => {
    displayKeys.forEach(key => {
      const val = result[key] || 0;
      const pct = (val / 10) * 100;
      const bar = document.getElementById(`bar-${key}`);
      if (bar) bar.style.width = pct + "%";
      animateCounter(`mval-${key}`, 0, val, 1000);
    });
  }, 200);

  // Extra metric labels
  if (result.technical_words_used !== undefined) {
    const extra = document.createElement("div");
    extra.className = "metric-card";
    extra.style.animationDelay = "0.5s";
    extra.innerHTML = `
      <div class="metric-name">Technical Terms Used</div>
      <div class="metric-bar-track">
        <div class="metric-bar-fill" style="background:#a78bfa;width:${Math.min(100, result.technical_words_used * 10)}%"></div>
      </div>
      <div class="metric-value" style="color:#a78bfa">${result.technical_words_used}<span class="metric-max"> terms</span></div>
    `;
    grid.appendChild(extra);
  }

  // Q&A Review
  document.getElementById("reviewQuestion").textContent = result.question || "—";
  const ans = result.answer || "—";
  document.getElementById("reviewAnswer").textContent   =
    ans.length > 400 ? ans.substring(0, 400) + "..." : ans;

  // Strengths
  const slist = document.getElementById("strengthsList");
  slist.innerHTML = (result.strengths || []).map(s => `<li>${s}</li>`).join("");

  // Improvements
  const ilist = document.getElementById("improvementsList");
  ilist.innerHTML = (result.improvements || []).map(s => `<li>${s}</li>`).join("");

  // Model hint
  document.getElementById("modelHintText").textContent =
    result.model_answer_hint || "Focus on structure, examples, and confident delivery.";
}

// ── Navigation ─────────────────────────────────────────────
function goNext() {
  const questions    = JSON.parse(sessionStorage.getItem("interviewQuestions") || "[]");
  const currentIndex = parseInt(sessionStorage.getItem("interviewIndex") || "0");

  if (currentIndex >= questions.length - 1) {
    goHome();
  } else {
    sessionStorage.setItem("interviewIndex", currentIndex + 1);
    window.location.href = "interview.html";
  }
}

function goHome() {
  sessionStorage.removeItem("interviewQuestions");
  sessionStorage.removeItem("interviewAnswers");
  sessionStorage.removeItem("interviewIndex");
  sessionStorage.removeItem("lastResult");
  window.location.href = "dashboard.html";
}

// ── Counter Animation ──────────────────────────────────────
function animateCounter(id, from, to, duration) {
  const el  = document.getElementById(id);
  if (!el) return;
  const step = (to - from) / (duration / 16);
  let current = from;
  const tick  = () => {
    current = Math.min(to, current + step);
    el.textContent = Math.round(current);
    if (current < to) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}