// ============================================================
//  interview.js  –  Interview session logic
// ============================================================

let questions    = [];
let currentIndex = 0;
let interviewType = "";
let answerMode   = "text";
let isAudioRecording = false;
let audioRecordTimer = null;
let audioSeconds     = 0;
let videoStream      = null;
let isVideoRecording = false;
let videoRecordTimer = null;
let videoSeconds     = 0;
let globalTimer      = null;
let globalSeconds    = 0;

window.addEventListener("DOMContentLoaded", async () => {
  const user = sessionStorage.getItem("user");
  if (!user) { window.location.href = "index.html"; return; }

  interviewType = sessionStorage.getItem("interviewType") || "hr";

  // Load questions (from session or server)
  const stored = sessionStorage.getItem("interviewQuestions");
  if (stored) {
    questions    = JSON.parse(stored);
    currentIndex = parseInt(sessionStorage.getItem("interviewIndex") || "0");
  } else {
    await loadQuestions();
  }

  renderQuestion();
  startGlobalTimer();

  // Set type badge
  document.getElementById("typeBadge").textContent =
    interviewType === "hr" ? "HR / Verbal Interview" : "Technical Interview";
  document.getElementById("interviewTitle").textContent =
    interviewType === "hr" ? "🎙️ Verbal / HR Interview" : "💻 Technical Interview";
});

async function loadQuestions() {
  try {
    const res  = await fetch(`/api/questions/${interviewType}?count=3`);
    const data = await res.json();
    questions  = data.questions || [];
    sessionStorage.setItem("interviewQuestions", JSON.stringify(questions));
    currentIndex = 0;
    sessionStorage.setItem("interviewIndex", "0");
  } catch (e) {
    // Fallback questions if server is down
    questions = interviewType === "hr"
      ? [
          { id:"f1", question:"Tell me about yourself.", tip:"Cover your background, skills, and goals.", category:"Introduction" },
          { id:"f2", question:"What are your greatest strengths?", tip:"Give 2-3 specific examples.", category:"Self-Assessment" },
          { id:"f3", question:"Why should we hire you?", tip:"Focus on unique value you bring.", category:"Value Proposition" }
        ]
      : [
          { id:"f1", question:"Explain Object-Oriented Programming.", tip:"Cover all 4 pillars with examples.", category:"OOP" },
          { id:"f2", question:"What is database normalization?", tip:"Explain 1NF, 2NF, 3NF.", category:"Databases" },
          { id:"f3", question:"What is REST API?", tip:"Cover HTTP methods and status codes.", category:"Web/API" }
        ];
    sessionStorage.setItem("interviewQuestions", JSON.stringify(questions));
  }
}

function renderQuestion() {
  const q = questions[currentIndex];
  if (!q) return;

  document.getElementById("qNumber").textContent   = `Q${currentIndex + 1}`;
  document.getElementById("qCategory").textContent = q.category || "General";
  document.getElementById("questionText").textContent = q.question;
  document.getElementById("tipText").textContent    = q.tip || "Take a moment and think clearly before answering.";
  document.getElementById("progressLabel").textContent = `Question ${currentIndex + 1} of ${questions.length}`;
  document.getElementById("progressFill").style.width  = `${((currentIndex + 1) / questions.length) * 100}%`;

  // Reset answer area
  document.getElementById("answerTextarea").value = "";
  document.getElementById("wordCount").textContent  = "0 words";
  document.getElementById("charCount").textContent  = "0 / 2000";
  setMode("text");
}

// ── Answer Mode Switch ─────────────────────────────────────
function setMode(mode) {
  answerMode = mode;

  ["text", "audio", "video"].forEach(m => {
    document.getElementById(`tab${m.charAt(0).toUpperCase() + m.slice(1)}`)
      .classList.toggle("mode-tab--active", m === mode);
    document.getElementById(`panel${m.charAt(0).toUpperCase() + m.slice(1)}`)
      .style.display = m === mode ? "block" : "none";
  });
}

// ── Text Mode ─────────────────────────────────────────────
document.getElementById("answerTextarea").addEventListener("input", function () {
  const words = this.value.trim() ? this.value.trim().split(/\s+/).length : 0;
  document.getElementById("wordCount").textContent = words + " words";
  document.getElementById("charCount").textContent = `${this.value.length} / 2000`;
});

// ── Audio Mode ────────────────────────────────────────────
function toggleAudioRecording() {
  if (!isAudioRecording) {
    startAudioRecording();
  } else {
    stopAudioRecording();
  }
}

function startAudioRecording() {
  isAudioRecording = true;
  audioSeconds     = 0;

  const btn = document.getElementById("audioRecordBtn");
  btn.classList.add("recording");
  btn.textContent = "⏹️";
  document.getElementById("audioStatus").textContent = "Recording... speak clearly and confidently";
  document.getElementById("audioTimer").style.display = "block";

  // Animate visualizer
  document.querySelectorAll(".vis-bar").forEach(b => b.classList.add("active"));

  audioRecordTimer = setInterval(() => {
    audioSeconds++;
    const m = Math.floor(audioSeconds / 60);
    const s = audioSeconds % 60;
    document.getElementById("audioTimer").textContent = `${m}:${s < 10 ? "0" : ""}${s}`;
  }, 1000);
}

function stopAudioRecording() {
  isAudioRecording = false;
  clearInterval(audioRecordTimer);

  const btn = document.getElementById("audioRecordBtn");
  btn.classList.remove("recording");
  btn.textContent = "▶️";
  document.getElementById("audioStatus").textContent =
    `✅ Recording saved — ${audioSeconds} seconds. Click to re-record.`;
  document.getElementById("audioTranscript").textContent =
    `Audio answer recorded (${audioSeconds}s). AI will evaluate based on content quality.`;

  document.querySelectorAll(".vis-bar").forEach(b => b.classList.remove("active"));
}

// ── Video Mode ────────────────────────────────────────────
async function startCamera() {
  try {
    videoStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    document.getElementById("videoFeed").srcObject = videoStream;
    document.getElementById("videoOverlay").style.display  = "none";
    document.getElementById("videoControls").style.display = "flex";
  } catch (e) {
    alert("Camera/microphone access was denied. Please allow access to use video mode.");
  }
}

function toggleVideoRecording() {
  if (!isVideoRecording) {
    startVideoRecording();
  } else {
    stopVideoRecording();
  }
}

function startVideoRecording() {
  if (!videoStream) return;
  isVideoRecording = true;
  videoSeconds     = 0;

  document.getElementById("videoRecordBtn").classList.add("recording");
  document.getElementById("videoRecordBtn").textContent = "⏹";
  document.getElementById("videoStatus").textContent    = "Recording...";
  document.getElementById("videoTimer").textContent     = "";

  videoRecordTimer = setInterval(() => {
    videoSeconds++;
    const m = Math.floor(videoSeconds / 60);
    const s = videoSeconds % 60;
    document.getElementById("videoTimer").textContent = `${m}:${s < 10 ? "0" : ""}${s}`;
  }, 1000);
}

function stopVideoRecording() {
  isVideoRecording = false;
  clearInterval(videoRecordTimer);

  document.getElementById("videoRecordBtn").classList.remove("recording");
  document.getElementById("videoRecordBtn").textContent = "⏺";
  document.getElementById("videoStatus").textContent    = `✅ Video recorded — ${videoSeconds}s`;
}

function stopVideoStream() {
  if (videoStream) {
    videoStream.getTracks().forEach(t => t.stop());
    videoStream = null;
  }
  clearInterval(videoRecordTimer);
}

// ── Global Timer ──────────────────────────────────────────
function startGlobalTimer() {
  globalSeconds = 0;
  globalTimer   = setInterval(() => {
    globalSeconds++;
    const m = Math.floor(globalSeconds / 60);
    const s = globalSeconds % 60;
    document.getElementById("globalTimer").textContent = `${m}:${s < 10 ? "0" : ""}${s}`;
  }, 1000);
}

// ── Submit Answer ─────────────────────────────────────────
async function submitAnswer() {
  let answer = "";

  if (answerMode === "text") {
    answer = document.getElementById("answerTextarea").value.trim();
    if (!answer) { showToast("Please type your answer before submitting."); return; }
    if (answer.split(/\s+/).length < 3) { showToast("Your answer is too short. Please elaborate."); return; }

  } else if (answerMode === "audio") {
    if (audioSeconds === 0) { showToast("Please record your audio answer first."); return; }
    if (isAudioRecording) stopAudioRecording();
    answer = `[Audio answer: ${audioSeconds} seconds recorded. Please evaluate based on content depth and fluency score.]`;

  } else if (answerMode === "video") {
    if (videoSeconds === 0 && !videoStream) { showToast("Please start your camera and record a video answer."); return; }
    if (isVideoRecording) stopVideoRecording();
    answer = `[Video answer: ${videoSeconds} seconds recorded. Please evaluate body language, confidence and verbal content.]`;
  }

  clearInterval(globalTimer);
  stopVideoStream();

  // Save current answer
  const answers = JSON.parse(sessionStorage.getItem("interviewAnswers") || "[]");
  answers.push({ question: questions[currentIndex], answer, mode: answerMode });
  sessionStorage.setItem("interviewAnswers", JSON.stringify(answers));
  sessionStorage.setItem("interviewIndex",   JSON.stringify(currentIndex));
  sessionStorage.setItem("pendingEval", JSON.stringify({
    question: questions[currentIndex].question,
    answer,
    type:     interviewType
  }));

  window.location.href = "evaluating.html";
}

// ── Modal ─────────────────────────────────────────────────
function confirmExit() {
  document.getElementById("exitModal").style.display = "flex";
}
function closeModal() {
  document.getElementById("exitModal").style.display = "none";
}
function exitInterview() {
  stopVideoStream();
  clearInterval(globalTimer);
  sessionStorage.removeItem("interviewQuestions");
  sessionStorage.removeItem("interviewAnswers");
  sessionStorage.removeItem("interviewIndex");
  window.location.href = "dashboard.html";
}

// ── Toast ─────────────────────────────────────────────────
function showToast(msg) {
  const t = document.createElement("div");
  t.style.cssText =
    "position:fixed;bottom:30px;left:50%;transform:translateX(-50%);" +
    "background:#f75fad;color:#fff;padding:12px 24px;border-radius:100px;" +
    "font-size:14px;font-weight:600;z-index:999;animation:fadeSlideUp .3s ease";
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}