// ============================================================
//  questions.js  –  Question bank for all interview types
// ============================================================

const hrQuestions = [
  {
    id: "hr1",
    question: "Tell me about yourself and your professional background.",
    tip: "Structure: Present role → Past experience → Future goals. Keep it under 2 minutes.",
    category: "Introduction"
  },
  {
    id: "hr2",
    question: "What are your greatest strengths and how have they contributed to your work?",
    tip: "Pick 2–3 genuine strengths and back each with a real example.",
    category: "Self-Assessment"
  },
  {
    id: "hr3",
    question: "Why should we hire you over other candidates?",
    tip: "Focus on the unique value only you bring — skills, mindset, or experience.",
    category: "Value Proposition"
  },
  {
    id: "hr4",
    question: "Describe a challenging situation at work and how you handled it.",
    tip: "Use the STAR method: Situation → Task → Action → Result.",
    category: "Behavioral"
  },
  {
    id: "hr5",
    question: "Where do you see yourself in 5 years?",
    tip: "Show ambition and growth while aligning with the company's direction.",
    category: "Career Goals"
  },
  {
    id: "hr6",
    question: "What is your biggest weakness and what are you doing to improve it?",
    tip: "Be honest but pick a weakness you are actively working to fix.",
    category: "Self-Awareness"
  },
  {
    id: "hr7",
    question: "How do you handle pressure, tight deadlines, or stressful situations?",
    tip: "Give a real example. Mention specific techniques you use.",
    category: "Stress Management"
  },
  {
    id: "hr8",
    question: "Tell me about a time you worked in a team and faced a conflict. How did you resolve it?",
    tip: "Focus on communication, empathy, and the outcome.",
    category: "Teamwork"
  },
  {
    id: "hr9",
    question: "Why do you want to work for our company specifically?",
    tip: "Research the company beforehand. Mention values, culture, or specific projects.",
    category: "Company Fit"
  },
  {
    id: "hr10",
    question: "What motivates you the most in your professional life?",
    tip: "Be specific and authentic. Avoid generic answers like 'money'.",
    category: "Motivation"
  }
];

const technicalQuestions = [
  {
    id: "tech1",
    question: "Explain Object-Oriented Programming and its four core principles.",
    tip: "Cover: Encapsulation, Inheritance, Polymorphism, Abstraction — with code-level examples.",
    category: "OOP"
  },
  {
    id: "tech2",
    question: "What is database normalization? Explain 1NF, 2NF, and 3NF with examples.",
    tip: "Use a simple table example to demonstrate each normal form step by step.",
    category: "Databases"
  },
  {
    id: "tech3",
    question: "Compare Arrays and Linked Lists. When would you use each?",
    tip: "Discuss time complexities: O(1) access vs O(n) access, insertion, deletion.",
    category: "Data Structures"
  },
  {
    id: "tech4",
    question: "What is a REST API? Explain HTTP methods and status codes.",
    tip: "Cover GET, POST, PUT, DELETE, PATCH. Mention 200, 201, 400, 401, 404, 500.",
    category: "Web / API"
  },
  {
    id: "tech5",
    question: "Explain recursion with an example. What are its pros and cons?",
    tip: "Use factorial or Fibonacci. Mention stack overflow risk and when to prefer iteration.",
    category: "Algorithms"
  },
  {
    id: "tech6",
    question: "What is the difference between SQL and NoSQL databases?",
    tip: "Compare schema, scalability, consistency, use cases. Give examples of each.",
    category: "Databases"
  },
  {
    id: "tech7",
    question: "Explain how the internet works when you type a URL in a browser.",
    tip: "Cover: DNS lookup → TCP connection → HTTP request → server → response → render.",
    category: "Networking"
  },
  {
    id: "tech8",
    question: "What is time complexity? Explain Big-O notation with examples.",
    tip: "Cover O(1), O(log n), O(n), O(n²). Relate to real algorithm examples.",
    category: "Algorithms"
  },
  {
    id: "tech9",
    question: "What is the difference between processes and threads?",
    tip: "Cover memory isolation, communication, context switching, use cases.",
    category: "Operating Systems"
  },
  {
    id: "tech10",
    question: "Explain version control with Git. What is the difference between merge and rebase?",
    tip: "Cover commit, branch, merge, rebase, pull request workflow.",
    category: "Tools / DevOps"
  }
];

function getRandomQuestions(type, count = 3) {
  const pool = type === "hr" ? hrQuestions : technicalQuestions;
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

module.exports = { hrQuestions, technicalQuestions, getRandomQuestions };