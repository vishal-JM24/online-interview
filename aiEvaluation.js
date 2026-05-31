// ============================================================
//  aiEvaluation.js  –  AI evaluation using Anthropic Claude API
// ============================================================

const https = require("https");

/**
 * Calls the Anthropic Claude API to evaluate an interview answer.
 * Returns structured scores and feedback.
 */
async function evaluateAnswer(question, answer, type) {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  const systemPrompt = `You are an expert interview coach with 15 years of experience 
evaluating candidates for top companies. You provide honest, constructive, data-driven feedback.
Always respond with ONLY valid JSON — no extra text, no markdown, no explanation outside the JSON.`;

  const userPrompt = `Evaluate this interview answer thoroughly.

Interview Type: ${type === "hr" ? "HR / Verbal / Behavioral" : "Technical"}
Question: "${question}"
Candidate's Answer: "${answer}"

${type === "hr" ? `
For HR/Verbal interviews, evaluate:
- grammar: Grammar, vocabulary, sentence structure (1-10)
- confidence: Confidence level shown through language choices (1-10) 
- relevance: How well the answer addresses the question (1-10)
- clarity: Clarity and structure of communication (1-10)
- stammering_score: Fluency — penalize if answer is fragmented or incoherent (1-10)
- pronunciation_note: Brief note on language clarity (string)
` : `
For Technical interviews, evaluate:
- grammar: Clarity and precision of technical explanation (1-10)
- confidence: Confidence and command of the subject (1-10)
- relevance: Technical correctness and relevance (1-10)  
- clarity: How clearly concepts are explained (1-10)
- technical_depth: Depth of technical knowledge shown (1-10)
- technical_words_used: Count of correct technical terms used (number)
`}

Also provide:
- overall: Weighted overall score as percentage (0-100)
- verdict: One of exactly: "Excellent", "Good", "Average", "Needs Work"
- strengths: Array of 2-3 specific strengths observed (strings)
- improvements: Array of 2-3 specific actionable improvements (strings)
- model_answer_hint: A 1-sentence hint about what an ideal answer would include

Return ONLY this JSON structure, nothing else:
{
  "grammar": number,
  "confidence": number,
  "relevance": number,
  "clarity": number,
  ${type === "hr" ? '"stammering_score": number, "pronunciation_note": string,' : '"technical_depth": number, "technical_words_used": number,'}
  "overall": number,
  "verdict": string,
  "strengths": [string, string],
  "improvements": [string, string],
  "model_answer_hint": string
}`;

  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 800,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }]
    });

    const options = {
      hostname: "api.anthropic.com",
      path: "/v1/messages",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Length": Buffer.byteLength(body)
      }
    };

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          const parsed = JSON.parse(data);
          if (parsed.error) {
            console.error("Anthropic API error:", parsed.error);
            resolve(getFallbackScore(answer, type));
            return;
          }
          const text = parsed.content
            .map((c) => c.text || "")
            .join("")
            .replace(/```json|```/g, "")
            .trim();
          const result = JSON.parse(text);
          resolve(result);
        } catch (e) {
          console.error("Parse error:", e.message);
          resolve(getFallbackScore(answer, type));
        }
      });
    });

    req.on("error", (e) => {
      console.error("Request error:", e.message);
      resolve(getFallbackScore(answer, type));
    });

    req.write(body);
    req.end();
  });
}

/**
 * Fallback scoring when API is unavailable.
 * Uses heuristics based on answer length and keyword presence.
 */
function getFallbackScore(answer, type) {
  const len = answer.trim().length;
  const wordCount = answer.trim().split(/\s+/).length;

  // Basic heuristic scoring
  let base = 40;
  if (wordCount > 20) base += 15;
  if (wordCount > 50) base += 15;
  if (wordCount > 100) base += 10;
  if (len > 10) base += 10;

  const score = Math.min(85, Math.max(30, base));
  const metricScore = Math.round(score / 10);

  const verdict =
    score >= 80 ? "Good" : score >= 60 ? "Average" : "Needs Work";

  const base_result = {
    grammar: metricScore,
    confidence: Math.max(1, metricScore - 1),
    relevance: metricScore,
    clarity: Math.max(1, metricScore - 1),
    overall: score,
    verdict,
    strengths: [
      wordCount > 30
        ? "Provided a detailed response"
        : "Attempted to answer the question",
      "Showed willingness to engage with the topic"
    ],
    improvements: [
      "Add specific real-world examples to support your points",
      "Structure your answer with a clear beginning, middle, and conclusion"
    ],
    model_answer_hint:
      "A strong answer includes specific examples, structured thinking, and clear communication."
  };

  if (type === "hr") {
    return { ...base_result, stammering_score: metricScore, pronunciation_note: "Unable to assess — text input" };
  } else {
    return { ...base_result, technical_depth: metricScore, technical_words_used: Math.floor(wordCount / 8) };
  }
}

module.exports = { evaluateAnswer };