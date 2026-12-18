// PrepPulse adaptive daily study plan engine. Excludes TOC and Compiler Design.
export const PLAN_SUBJECTS = [
  "C Programming",
  "Data Structures & Algorithms",
  "DBMS",
  "Operating Systems",
  "Computer Networks",
  "COA",
  "Discrete Mathematics",
  "Digital Logic",
  "Engineering Mathematics",
  "General Aptitude",
];

export const PLAN_TOPICS = {
  "C Programming": ["Pointers", "Arrays & Strings", "Functions & Recursion", "Structures & Unions", "Memory Management"],
  "Data Structures & Algorithms": ["Arrays & Linked Lists", "Stacks & Queues", "Trees", "Graphs", "Sorting & Searching", "Dynamic Programming"],
  DBMS: ["ER Model", "Relational Algebra", "Normalization", "Transactions", "Indexing", "SQL"],
  "Operating Systems": ["Processes & Threads", "CPU Scheduling", "Deadlocks", "Memory Management", "File Systems", "Synchronization"],
  "Computer Networks": ["OSI & TCP/IP", "Data Link Layer", "Routing", "Transport Layer", "Congestion Control", "Application Layer"],
  COA: ["Instruction Set", "Pipelining", "Cache Memory", "Memory Hierarchy", "I/O Organization"],
  "Discrete Mathematics": ["Logic", "Set Theory", "Relations & Functions", "Combinatorics", "Graph Theory", "Probability"],
  "Digital Logic": ["Boolean Algebra", "Combinational Circuits", "Sequential Circuits", "Number Systems", "Karnaugh Maps"],
  "Engineering Mathematics": ["Linear Algebra", "Calculus", "Differential Equations", "Probability & Statistics", "Numerical Methods"],
  "General Aptitude": ["Verbal Ability", "Quantitative Aptitude", "Data Interpretation", "Logical Reasoning"],
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const subjectMistakes = (mistakes, subject) => mistakes.filter((mistake) => mistake.subject === subject);
const getWeaknessScore = (subject, progress, mistakes) => {
  const mastery = clamp(Number(progress?.[subject]?.percent ?? 0), 0, 100);
  const errors = subjectMistakes(mistakes, subject);
  // Low mastery and repeated mistakes raise a subject's priority. Recent mistakes get a small extra boost.
  const recentErrors = errors.filter((error) => {
    if (!error.createdAt) return false;
    const age = Date.now() - new Date(error.createdAt).getTime();
    return Number.isFinite(age) && age >= 0 && age <= 7 * 24 * 60 * 60 * 1000;
  }).length;
  return (100 - mastery) + Math.min(25, errors.length * 5) + Math.min(10, recentErrors * 2);
};

const stableSeed = (value) => [...String(value)].reduce((total, char) => total + char.charCodeAt(0), 0);
const chooseTopic = (subject, seed, progress, offset = 0) => {
  const topics = PLAN_TOPICS[subject] || ["Review core concepts", "Solve practice questions"];
  const mastery = clamp(Number(progress?.[subject]?.percent ?? 0), 0, 100);
  return topics[(seed + offset + Math.floor(mastery / 10)) % topics.length];
};

/** Creates three distinct-subject tasks using mastery, mistake frequency and mistake recency. */
function generateAdaptivePlan({ progress = {}, mistakes = [], dateKey = new Date().toISOString().slice(0, 10) } = {}) {
  const seed = stableSeed(dateKey);
  const ranked = PLAN_SUBJECTS.map((subject) => ({
    subject,
    score: getWeaknessScore(subject, progress, mistakes),
    errorCount: subjectMistakes(mistakes, subject).length,
  })).sort((a, b) => b.score - a.score || a.subject.localeCompare(b.subject));

  const used = new Set();
  const takeSubject = (preferred) => {
    const choice = preferred.find((item) => !used.has(item.subject)) || ranked.find((item) => !used.has(item.subject));
    if (!choice) return PLAN_SUBJECTS[0];
    used.add(choice.subject);
    return choice.subject;
  };

  const primary = takeSubject(ranked);
  const mistakeRanked = ranked.filter((item) => item.errorCount > 0);
  const mistakeSubject = takeSubject(mistakeRanked);
  const practiceSubject = takeSubject(ranked.slice((seed % ranked.length)));
  const subjectErrors = subjectMistakes(mistakes, mistakeSubject);
  const frequentMistake = subjectErrors.reduce((best, item) => {
    const count = subjectErrors.filter((candidate) => candidate.topic === item.topic).length;
    return !best || count > best.count ? { topic: item.topic, count } : best;
  }, null);
  const primaryTopic = chooseTopic(primary, seed, progress);
  const mistakeTopic = frequentMistake?.topic || chooseTopic(mistakeSubject, seed, progress, 2);
  const practiceTopic = chooseTopic(practiceSubject, seed, progress, 4);
  const baseId = Date.now();
  return [
    { id: baseId, title: "Study your weakest subject", subject: primary, topic: primaryTopic, minutes: 90, done: false, auto: true, planType: "weakness" },
    { id: baseId + 1, title: subjectErrors.length ? "Revisit a repeated mistake" : "Build topic fundamentals", subject: mistakeSubject, topic: mistakeTopic, minutes: 60, done: false, auto: true, planType: "revision" },
    { id: baseId + 2, title: "Solve practice questions", subject: practiceSubject, topic: practiceTopic, minutes: 45, done: false, auto: true, planType: "practice" },
  ];
}


// Explicit named export for App.jsx and the Vite production bundler.
export { generateAdaptivePlan };
