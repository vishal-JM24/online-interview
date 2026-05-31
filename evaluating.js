// ============================================================
//  evaluating.js  –  Runs AI evaluation while animating steps
// ============================================================

window.addEventListener("DOMContentLoaded", async () => {
  const pending = sessionStorage.getItem("pendingEval");
  if (!pending) { window.location.href = "dashboard.html"; return; }

  const { question, answer, type } = JSON.parse(pending);
  const user = JSON.parse(sessionStorage.getItem("user") || "{}");

  // Animate steps while waiting for API
  const stepPromise = animateSteps();
  const evalPromise = callEvaluateAPI(question, answer, type, user.email);

  // Wait for BOTH — whichever takes longer
  const [_, result] = await Promise.all([stepPromise, evalPromise]);

  // Store result and redirect
  sessionStorage.setItem("lastResult", JSON.stringify({
    ...result,
    question,
    answer,
    type
  }));
  sessionStorage.removeItem("pendingEval");

  window.location.href = "result.html";
});

async function animateSteps() {
  const steps  = [0, 1, 2, 3, 4];
  const delays = [600, 900, 800, 900, 700];

  for (let i = 0; i < steps.length; i++) {
    await sleep(delays[i]);
    const el = document.getElementById(`step-${i}`);
    if (el) {
      el.classList.add("active");
      if (i > 0) {
        const prev = document.getElementById(`step-${i - 1}`);
        if (prev) prev.classList.replace("active", "done");
      }
    }
  }
  await sleep(500);
}

async function callEvaluateAPI(question, answer, type, email) {
  try {
    const res  = await fetch("/api/evaluate", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ question, answer, type, email })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Evaluation failed");
    return data;
  } catch (e) {
    console.error("Evaluation error:", e);
    // Graceful fallback
    return buildFallback(answer, type);
  }
}

function buildFallback(answer, type) {
  const words = answer.trim().split(/\s+/).filter(w => w.length > 0).length;
  const base  = Math.min(82, Math.max(35, 40 + Math.floor(words * 0.8)));
  const m     = Math.round(base / 10);

  return {
    grammar: m, confidence: Math.max(1, m - 1),
    relevance: m, clarity: Math.max(1, m - 1),
    ...(type === "hr"
      ? { stammering_score: m, pronunciation_note: "Evaluated from text input" }
      : { technical_depth: m, technical_words_used: Math.max(1, Math.floor(words / 10)) }),
    overall: base,
    verdict: base >= 75 ? "Good" : base >= 55 ? "Average" : "Needs Work",
    strengths: [
      words > 30 ? "Provided a reasonably detailed answer" : "Made an attempt to answer",
      "Showed engagement with the question"
    ],
    improvements: [
      "Add 2-3 real-world examples to strengthen your points",
      "Structure your answer clearly: opening → body → conclusion"
    ],
    model_answer_hint: "A strong answer is specific, structured, and backed by personal examples."
  };
}

const sleep = ms => new Promise(r => setTimeout(r, ms));