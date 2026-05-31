let currentUser = null;

window.addEventListener("DOMContentLoaded", () => {
  const stored = sessionStorage.getItem("user");
  if (!stored) { window.location.href = "index.html"; return; }
  currentUser = JSON.parse(stored);
  initDashboard();
});

function initDashboard() {
  const firstName = (currentUser.name || currentUser.email).split(" ")[0];
  document.getElementById("firstName").textContent = firstName;
  document.getElementById("navUserName").textContent = currentUser.name || currentUser.email;
  document.getElementById("navAvatar").textContent = firstName.charAt(0).toUpperCase();
  fetchSessions();
}

async function fetchSessions() {
  try {
    const res  = await fetch(`/api/sessions/${encodeURIComponent(currentUser.email)}`);
    const data = await res.json();
    if (res.ok) updateStats(data.sessions || []);
  } catch (e) { updateStats([]); }
}

function updateStats(sessions) {
  document.getElementById("statTotal").textContent = sessions.length;
  if (sessions.length > 0) {
    const avg  = Math.round(sessions.reduce((s, x) => s + x.score, 0) / sessions.length);
    const best = Math.max(...sessions.map(s => s.score));
    document.getElementById("statAvg").textContent  = avg + "%";
    document.getElementById("statBest").textContent = best + "%";
    const days = [...new Set(sessions.map(s => s.date.split("T")[0]))].sort().reverse();
    let streak = 0, check = new Date().toISOString().split("T")[0];
    for (const day of days) {
      if (day === check) {
        streak++;
        const d = new Date(check);
        d.setDate(d.getDate() - 1);
        check = d.toISOString().split("T")[0];
      } else break;
    }
    document.getElementById("statStreak").textContent = streak;
    renderSessions(sessions);
  }
}

function renderSessions(sessions) {
  document.getElementById("recentSection").style.display = "flex";
  document.getElementById("sessionsList").innerHTML = sessions.map(s => {
    const verdictClass = {
      "Excellent": "verdict--excellent",
      "Good":      "verdict--good",
      "Average":   "verdict--average",
      "Needs Work":"verdict--needs"
    }[s.verdict] || "verdict--average";

    const date = new Date(s.date).toLocaleDateString("en-IN", {
      day:"numeric", month:"short", year:"numeric",
      hour:"2-digit", minute:"2-digit"
    });

    const modeIcon = s.answerMode === "audio" ? "🎙️" : s.answerMode === "video" ? "📹" : "✏️";
    const metrics  = s.metrics || {};
    const scoreColor = s.score >= 75 ? "var(--accent-green)" : s.score >= 55 ? "var(--accent-blue)" : "var(--accent-amber)";

    return `
      <div class="session-item" style="flex-direction:column;align-items:flex-start;gap:16px;padding:24px">

        <!-- Top row: type + score -->
        <div style="display:flex;justify-content:space-between;width:100%;align-items:flex-start">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <span class="session-type">${s.type === "hr" ? "🎙️ HR / Verbal" : "💻 Technical"}</span>
              <span style="font-size:11px;color:var(--text-muted);background:var(--surface);padding:3px 10px;border-radius:100px;border:1px solid var(--border)">${modeIcon} ${s.answerMode || "text"}</span>
            </div>
            <div style="font-size:15px;font-weight:600;margin-top:8px;color:var(--text);line-height:1.4">${s.question || ""}</div>
            <div style="font-size:12px;color:var(--text-muted);margin-top:4px">🕐 ${date}</div>
          </div>
          <div style="text-align:right;flex-shrink:0;margin-left:16px">
            <div style="font-size:32px;font-weight:900;font-family:var(--font-mono);color:${scoreColor}">${s.score}%</div>
            <div class="session-verdict ${verdictClass}" style="margin-top:6px">${s.verdict}</div>
          </div>
        </div>

        <!-- Metrics row -->
        ${Object.keys(metrics).length > 0 ? `
        <div style="display:flex;gap:8px;flex-wrap:wrap;width:100%">
          ${Object.entries(metrics).map(([k, v]) => `
            <div style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:8px 14px;text-align:center;min-width:70px">
              <div style="font-size:9px;text-transform:uppercase;letter-spacing:.6px;color:var(--text-muted);margin-bottom:4px">${k.replace(/_/g," ")}</div>
              <div style="font-size:20px;font-weight:900;font-family:var(--font-mono);color:var(--accent-blue)">${v}<span style="font-size:11px;color:var(--text-muted)">/10</span></div>
            </div>
          `).join("")}
        </div>` : ""}

        <!-- Answer preview -->
        ${s.answer ? `
        <div style="width:100%;background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:14px 16px">
          <div style="font-size:10px;text-transform:uppercase;letter-spacing:.6px;color:var(--text-muted);margin-bottom:6px">📝 Your Answer</div>
          <div style="font-size:13px;color:var(--text-muted);line-height:1.6">${(s.answer || "").substring(0, 250)}${(s.answer || "").length > 250 ? "..." : ""}</div>
        </div>` : ""}

        <!-- Strengths & Improvements -->
        ${s.strengths?.length ? `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%">
          <div style="background:rgba(34,211,165,.05);border:1px solid rgba(34,211,165,.15);border-radius:10px;padding:14px 16px">
            <div style="font-size:10px;font-weight:700;color:var(--accent-green);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px">✅ Strengths</div>
            ${(s.strengths || []).map(x => `<div style="font-size:12px;color:var(--text-muted);margin-bottom:5px;line-height:1.4">• ${x}</div>`).join("")}
          </div>
          <div style="background:rgba(245,166,35,.05);border:1px solid rgba(245,166,35,.15);border-radius:10px;padding:14px 16px">
            <div style="font-size:10px;font-weight:700;color:var(--accent-amber);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px">🔧 Improvements</div>
            ${(s.improvements || []).map(x => `<div style="font-size:12px;color:var(--text-muted);margin-bottom:5px;line-height:1.4">• ${x}</div>`).join("")}
          </div>
        </div>` : ""}

        <!-- Model hint -->
        ${s.model_answer_hint ? `
        <div style="width:100%;background:rgba(167,139,250,.05);border:1px solid rgba(167,139,250,.2);border-radius:10px;padding:12px 16px">
          <div style="font-size:10px;font-weight:700;color:var(--accent-purple);text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px">💬 Model Answer Hint</div>
          <div style="font-size:13px;color:var(--text-muted);line-height:1.5">${s.model_answer_hint}</div>
        </div>` : ""}

      </div>`;
  }).join("");
}

function startInterview(type) {
  sessionStorage.setItem("interviewType", type);
  sessionStorage.removeItem("interviewQuestions");
  sessionStorage.removeItem("interviewIndex");
  sessionStorage.removeItem("interviewAnswers");
  window.location.href = "interview.html";
}

function logout() {
  sessionStorage.clear();
  window.location.href = "index.html";
}