import { z } from 'zod';

export const interviewRoles = ['Backend engineer', 'Full-stack engineer', 'Frontend engineer', 'Software engineer'];
export const interviewSchema = z.object({ role: z.enum(interviewRoles), date: z.iso.date() });

export function interviewCountdown(date, today) {
  return Math.round((Date.parse(date) - Date.parse(today)) / 86400000);
}

export function rolePreparation(role = 'Software engineer') {
  const frontend = role === 'Frontend engineer';
  return [
    { title: 'DSA patterns', detail: 'Recognize patterns, solve, then explain your reasoning.', path: '/app/plans?plan=dsa21' },
    { title: frontend ? 'Frontend engineering' : 'Backend engineering', detail: frontend ? 'Rendering, data loading, accessibility and performance.' : 'API contracts, SQL, caching, retries and production debugging.', path: '/app/roadmaps?path=' + (frontend ? 'frontend' : 'backend') },
    { title: 'System design', detail: frontend ? 'Design a client with caching, pagination and resilient requests.' : 'Start with one service: storage, failure modes and trade-offs.', path: '/app/roadmaps?path=systems' },
    { title: 'Mock interview', detail: 'Practise a role-specific scenario aloud, then reflect.', path: '/app/coding?section=mock' },
  ];
}

export function mockScenario(role = 'Software engineer') {
  if (role === 'Frontend engineer') return { title: 'Build a searchable activity feed', prompt: 'Design a feed with search and pagination. Explain how you handle stale responses, loading and error states, keyboard access, and a slow network.', followup: 'What changes when the feed has 100,000 items? Compare client caching and server pagination.' };
  if (role === 'Full-stack engineer') return { title: 'Design an order status feature', prompt: 'Walk through a client, API and database for placing an order and checking its status. Handle retries, validation, duplicate submissions and partial failures.', followup: 'How do you keep the client consistent when a background worker updates an order?' };
  return { title: 'Design a reliable background job API', prompt: 'Design an API that accepts a report request and processes it in the background. Describe the request contract, database records, worker and status endpoint. Handle duplicate requests and worker failures.', followup: 'A worker crashes after completing a job but before acknowledging it. Explain your retry and idempotency strategy, and what you would monitor.' };
}
