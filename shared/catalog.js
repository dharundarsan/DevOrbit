import seed from './plans.json' with { type: 'json' };
import { learningTask } from './learning-flow.js';

export const connectors = {
  github: { name: 'GitHub', signIn: 'https://github.com/login', home: 'https://github.com/' },
  leetcode: { name: 'LeetCode', signIn: 'https://leetcode.com/accounts/login/', home: 'https://leetcode.com/problemset/' },
  neetcode: { name: 'NeetCode', signIn: 'https://neetcode.io/', home: 'https://neetcode.io/roadmap' },
};

export const curatedPlans = seed.plans.map(plan => ({ ...plan, version: 1,
  days: plan.days.map((day, index) => ({ ...day, tasks: day.tasks.map(task => learningTask(plan, index, task)) })),
}));
export const focusTasks = [
  ['digest', 'Read the daily tech digest', 'Tech Feed', 10, 'feed'],
  ['deep-dive', 'Read an engineering deep dive', 'Engineering blogs', 15, 'reels'],
  ['practice', 'Practice a coding problem', 'Practice', 25, 'coding'],
  ['learn', 'Study an engineering concept', 'Learning Roadmaps', 15, 'roadmaps'],
  ['review', 'Review due flashcards', 'Daily Revision', 10, 'revision'],
];

export const problems = [
  ['Two Sum', 'Arrays & Hashing', 'Easy', 'two-sum'], ['Contains Duplicate', 'Arrays & Hashing', 'Easy', 'contains-duplicate'],
  ['Group Anagrams', 'Arrays & Hashing', 'Medium', 'group-anagrams'], ['Top K Frequent Elements', 'Arrays & Hashing', 'Medium', 'top-k-frequent-elements'],
  ['Valid Sudoku', 'Arrays & Hashing', 'Medium', 'valid-sudoku'], ['Longest Consecutive Sequence', 'Arrays & Hashing', 'Medium', 'longest-consecutive-sequence'],
  ['Valid Palindrome', 'Two Pointers', 'Easy', 'valid-palindrome'], ['3Sum', 'Two Pointers', 'Medium', '3sum'],
  ['Valid Parentheses', 'Stack', 'Easy', 'valid-parentheses'], ['Binary Search', 'Binary Search', 'Easy', 'binary-search'],
  ['Best Time to Buy and Sell Stock', 'Sliding Window', 'Easy', 'best-time-to-buy-and-sell-stock'],
  ['Reverse Linked List', 'Linked List', 'Easy', 'reverse-linked-list'], ['Maximum Depth of Binary Tree', 'Trees', 'Easy', 'maximum-depth-of-binary-tree'],
  ['Implement Trie (Prefix Tree)', 'Tries', 'Medium', 'implement-trie-prefix-tree'], ['Kth Largest Element in a Stream', 'Heap / Priority Queue', 'Easy', 'kth-largest-element-in-a-stream'],
  ['Subsets', 'Backtracking', 'Medium', 'subsets'], ['Number of Islands', 'Graphs', 'Medium', 'number-of-islands'],
  ['Climbing Stairs', 'Dynamic Programming', 'Easy', 'climbing-stairs'], ['Jump Game', 'Greedy', 'Medium', 'jump-game'],
  ['Merge Intervals', 'Intervals', 'Medium', 'merge-intervals'], ['Rotate Image', 'Math / Geometry', 'Medium', 'rotate-image'],
  ['Number of 1 Bits', 'Bit Manipulation', 'Easy', 'number-of-1-bits'], ['Minimum Window Substring', 'Sliding Window', 'Hard', 'minimum-window-substring'],
].map(([title, topic, difficulty, id]) => ({ id, title, topic, difficulty, url: `https://leetcode.com/problems/${id}/` }));

export const roadmap = [
  ['Arrays & Hashing', 'Use indexed storage and hash maps to trade space for lookup time.'],
  ['Two Pointers', 'Maintain an invariant while shrinking or traversing a range.', 'Arrays & Hashing'],
  ['Stack', 'Model nesting, monotonic order, and work that must be processed in reverse.', 'Arrays & Hashing'],
  ['Sliding Window', 'Track what changes as the bounds move.', 'Two Pointers'],
  ['Binary Search', 'Search a sorted range or a monotonic condition.', 'Two Pointers'],
  ['Linked List', 'Rewire nodes while preserving reachability.', 'Two Pointers'],
  ['Trees', 'Traverse a hierarchy and combine subtree results.', 'Stack'],
  ['Tries', 'Share prefixes to support fast lookup and autocomplete.', 'Trees'],
  ['Heap / Priority Queue', 'Maintain a running optimum over changing inputs.', 'Trees'],
  ['Backtracking', 'Enumerate choices, undo state and prune branches.', 'Trees'],
  ['Graphs', 'Choose breadth-first or depth-first search for the shape of the problem.', 'Trees'],
  ['Dynamic Programming', 'Define state, recurrence and base cases.', 'Backtracking'],
  ['Greedy', 'Prove why a local choice preserves an optimal solution.', 'Dynamic Programming'],
  ['Intervals', 'Use ordering to detect overlap or select compatible ranges.', 'Greedy'],
  ['Math / Geometry', 'Turn mathematical relationships into clear invariants.', 'Arrays & Hashing'],
  ['Bit Manipulation', 'Use masks, shifts and XOR to represent and update state.', 'Arrays & Hashing'],
];

export const tracks = [
  ['Backend engineering', 'REST APIs, authentication, caching and concurrency', 'https://roadmap.sh/backend'],
  ['Databases', 'Indexing, transactions and SQL tuning', 'https://www.postgresql.org/docs/current/tutorial.html'],
  ['System design', 'Load balancing, queues and distributed systems', 'https://github.com/donnemartin/system-design-primer'],
  ['CS fundamentals', 'Memory, operating systems and networking', 'https://teachyourselfcs.com/'],
  ['Cloud & DevOps', 'Containers, CI/CD and observability', 'https://roadmap.sh/devops'],
  ['Frontend engineering', 'React, browser rendering and performance', 'https://react.dev/learn'],
  ['AI engineering', 'LLMs, retrieval and evaluations', 'https://huggingface.co/learn'],
  ['Quality & security', 'Testing, secure coding and debugging', 'https://owasp.org/www-project-top-ten/'],
];

export const library = [
  ['Designing Data-Intensive Applications', 'Book', 'https://dataintensive.net/'],
  ['The Pragmatic Programmer', 'Book', 'https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/'],
  ['Computer Systems: A Programmer’s Perspective', 'Book', 'https://csapp.cs.cmu.edu/'],
  ['System Design Interview', 'Book', 'https://www.hellointerview.com/learn/system-design/in-a-hurry/introduction'],
  ['React Learn', 'Documentation', 'https://react.dev/learn'],
  ['PostgreSQL Tutorial', 'Documentation', 'https://www.postgresql.org/docs/current/tutorial.html'],
];
