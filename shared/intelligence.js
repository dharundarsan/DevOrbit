// Bounded decisions shared by the provider adapter and the offline UI.
export const decisionTasks = {
  navigation: { title: 'Orbit Command', description: 'Find the right place to learn.', example: 'Show me the coding problems I struggled with', options: {
    today: 'Today: daily learning tasks and available learning time', plans: 'Plans: structured learning plans and career goals',
    coding: 'Coding Practice: solve problems or revisit difficult attempts', feed: 'Tech Feed: technical news and articles',
    vault: 'Knowledge Vault: saved notes and personal knowledge', revision: 'Daily Revision: flashcards and recall',
    mentor: 'AI Mentor: explanations, hints and code reviews', github: 'GitHub Explore: repositories and open source',
    battles: 'Battle Arena: compete in a challenge', unknown: 'Unclear request or unsupported action',
  } },
  mentor: { title: 'Mentor routing', description: 'Choose the right kind of help.', example: 'Give me a hint without revealing the solution', options: {
    hint: 'Progressive hint for a coding problem', review: 'Review code for correctness and improvements',
    revision: 'Create revision questions and recall exercises', article: 'Explain a supplied article', explain: 'Explain a technical concept', unknown: 'Unclear or unrelated request',
  } },
  topics: { title: 'Topic suggestions', description: 'Connect an insight to a learning area.', example: 'A SQL index speeds up reads but adds work to every write', options: {
    database: 'Databases: SQL, indexing, queries and storage', backend: 'Backend: APIs, servers, retries and distributed systems',
    frontend: 'Frontend: React, CSS, browser and accessibility', ai: 'AI: machine learning, models and inference',
    algorithms: 'Algorithms: data structures, complexity and coding problems', unknown: 'No matching technical topic',
  } },
};
const patterns = {
  navigation: { today: /today|minutes|daily session/i, plans: /plan|career|learn.*sql/i, coding: /problem|coding|struggled|leetcode/i, feed: /news|article|happening/i, vault: /notes?|vault/i, revision: /flashcard|revis|recall/i, mentor: /explain|hint|review.*code/i, github: /github|repositor|open source/i, battles: /compet|battle|challenge.*friend/i },
  mentor: { hint: /hint|stuck|without.*solution/i, review: /review|debug/i, revision: /revis|quiz|recall/i, article: /article|summari[sz]/i, explain: /explain|why|how|concept/i },
  topics: { database: /sql|index|database|query/i, backend: /api|server|retr|distributed/i, frontend: /react|css|browser|accessibility/i, ai: /model|machine learning|inference|\bai\b/i, algorithms: /algorithm|complexity|data structure|array/i },
};
export function localDecision(task, text) {
  const matches = Object.entries(patterns[task] || {}).filter(([, pattern]) => pattern.test(text)).map(([key]) => key);
  return { choice: matches[0] || 'unknown', matches, confidence: null, probabilities: null, source: 'Local rules' };
}
export function decisionDestination(task, choice) {
  if (choice === 'unknown') return null;
  if (task === 'navigation' && Object.hasOwn(decisionTasks.navigation.options, choice)) return '/app/' + choice;
  if (task === 'mentor') return '/app/mentor';
  if (task === 'topics') return '/app/vault';
  return null;
}
