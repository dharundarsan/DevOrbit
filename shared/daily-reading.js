// Stable identifiers keep completed readings and saved cards independent of the rotation.
const readings = [
  {
    id: 'window', topic: 'DSA patterns', title: 'When can a sliding window shrink?',
    concept: 'A sliding window works when moving an edge changes the constraint in a predictable direction. For a sum of positive numbers, extending the right edge increases the sum and dropping the left value decreases it.',
    example: 'Find the longest stretch with a sum of at most 7. In [4, 2, 3], adding 3 takes the sum to 9. Drop 4 and the window [2, 3] is valid again.',
    question: 'Why can the same rule miss the longest valid window in [8, −3] with a limit of 7?',
    choices: ['The window must contain three values', 'Dropping 8 early loses a valid pair', 'The limit must be even'], answer: 1,
    why: 'The first value exceeds 7, but the pair sums to 5. A later negative number can repair an oversized window, so discarding the first value is unsafe.',
  },
  {
    id: 'retries', topic: 'System design', title: 'What if the response never arrives?',
    concept: 'A timeout tells a client that it missed the response. The server may already have committed the operation. An idempotency key identifies one logical operation across multiple attempts.',
    example: 'A report request creates job 42, then the network drops. Store the key and job ID together in one transaction. A retry with the same key and payload can return job 42.',
    question: 'How should a client retry a timed-out report request without creating a second job?',
    choices: ['Use a fresh key on each attempt', 'Wait exactly five seconds', 'Send the original key and payload again'], answer: 2,
    why: 'The server uses the original key to find the committed job. Enforce uniqueness per caller and reject a different payload under the same key.',
  },
  {
    id: 'index-order', topic: 'Backend', title: 'Which column goes first in an index?',
    concept: 'A composite B-tree orders rows by the first column, then breaks ties using the second. Think of a contact list sorted by surname and then given name.',
    example: 'An orders page filters by one customer and asks for the newest ten orders. Keeping each customer’s rows together lets the database scan a short ordered range.',
    question: 'Which index best supports fetching one customer’s ten newest orders?',
    choices: ['(customer_id, created_at DESC)', '(created_at DESC, order_total)', '(order_total, customer_id)'], answer: 0,
    why: 'The equality filter selects one customer’s range. The timestamp orders that range, so the scan can stop after ten matches.',
  },
  {
    id: 'search-race', topic: 'Frontend', title: 'Why search results jump backwards',
    concept: 'Network responses can arrive in a different order from the requests. Debouncing reduces the number of requests, but two requests can still overlap.',
    example: 'A search for “ca” starts first. “cache” finishes first. If both callbacks update the results unconditionally, the slow response replaces the useful results.',
    question: 'Which check prevents an outdated search response from replacing newer results?',
    choices: ['Only show the shortest response', 'Apply results only for the latest request ID', 'Delay every response by 200 ms'], answer: 1,
    why: 'Compare the response’s request ID with the current one before changing results, errors or loading state. Cancelling obsolete requests can also save work.',
  },
  {
    id: 'complement', topic: 'DSA patterns', title: 'Look up the missing half',
    concept: 'Two Sum turns a search for a pair into a lookup. As you scan, keep a map from each earlier value to its index. Look for the difference between the target and the current value.',
    example: 'For [3, 3] and target 6, the first 3 finds nothing. Store its index. The next 3 finds the earlier 3 and returns two distinct positions.',
    question: 'With target 6 and input [3], what goes wrong if you insert before looking up the complement?',
    choices: ['The same index can match itself', 'The map loses its ordering', 'The lookup becomes linear'], answer: 0,
    why: 'The needed value is also 3. Looking up before inserting guarantees that every match is at an earlier index.',
  },
  {
    id: 'stampede', topic: 'System design', title: 'One expired key, a thousand queries',
    concept: 'When a popular cache entry expires, many requests can miss together. If each request regenerates the entry, the database sees a sudden burst of identical work.',
    example: 'For a busy product page, the first miss starts a fetch. Other requests for that key share the in-flight result. Requests for different products continue independently.',
    question: 'What limits simultaneous database reads for the same missing cache key?',
    choices: ['Cache every key for exactly one minute', 'Share one in-flight fetch per key', 'Immediately retry each miss twice'], answer: 1,
    why: 'Coalescing concurrent misses lets one fetch serve many waiters. A per-process implementation still allows one fetch on each server.',
  },
  {
    id: 'pagination', topic: 'Backend', title: 'A cursor needs a tie-breaker',
    concept: 'A cursor records the last position in an ordered result. If several records share that position, the next page can skip rows or repeat them.',
    example: 'Three messages share a timestamp. Page one ends after the first two. Asking for strictly older timestamps loses the third message.',
    question: 'What should a descending message feed use as its cursor when timestamps can tie?',
    choices: ['The timestamp alone', 'The number of visible messages', 'The timestamp and a unique message ID'], answer: 2,
    why: 'Order by both fields and continue after the last pair using the same comparison. Every message then has a distinct position.',
  },
  {
    id: 'keys', topic: 'Frontend', title: 'Why a checkbox moves to another row',
    concept: 'A UI framework uses keys to match list items between renders. Index keys describe positions, which change when a user sorts, filters or inserts a row.',
    example: 'Select the second task in a list with local checkbox state. Insert a new task at the top. The component at index 1 now renders a different task.',
    question: 'Which key keeps local editing state with the same task after reordering?',
    choices: ['The stable task ID', 'The current array index', 'A new random number on every render'], answer: 0,
    why: 'A stable key preserves identity across moves. An index can transfer state to another row, while a new random key discards state on each render.',
  },
  {
    id: 'lower-bound', topic: 'DSA patterns', title: 'Binary search with duplicates',
    concept: 'To find the first value at least as large as a target, keep the search interval half open. Everything before the left boundary is too small. Everything at or beyond the right boundary is large enough.',
    example: 'In [1, 4, 4, 9], a match at index 2 is useful, but index 1 might also match. Keep index 2 as the best upper boundary while searching left.',
    question: 'When a midpoint equals the target in a lower-bound search over [left, right), what should change?',
    choices: ['Return the midpoint immediately', 'Set left to mid + 1', 'Set right to mid'], answer: 2,
    why: 'The midpoint is a valid candidate. Moving the right boundary to it preserves that answer while checking earlier positions.',
  },
  {
    id: 'backoff', topic: 'System design', title: 'Why retries arrive in waves',
    concept: 'If many clients fail together and all wait the same amount of time, their retries arrive together too. Jitter introduces a random delay within the retry window.',
    example: 'A service restarts while 500 workers are polling. Instead of every worker retrying at exactly two seconds, each picks a delay between zero and two seconds.',
    question: 'Which retry policy helps a recovering service avoid repeated synchronized bursts?',
    choices: ['Bounded exponential backoff with jitter', 'A fixed one-second delay for everyone', 'Unlimited immediate retries'], answer: 0,
    why: 'Backoff reduces the retry rate and jitter spreads requests over time. Limit attempts and retry only operations that are safe to repeat.',
  },
  {
    id: 'n-plus-one', topic: 'Backend', title: 'The hidden cost of a list endpoint',
    concept: 'Fetching a list in one query and then loading a related row inside a loop creates an N+1 query pattern. Individual queries can look fast while the endpoint stays slow.',
    example: 'A page loads 50 tickets, then asks the database for each assignee. Collecting unique assignee IDs and fetching them in one batch removes most round trips.',
    question: 'How many queries fetch 50 tickets and then all their assignees in a single additional batch?',
    choices: ['50', '2', '51'], answer: 1,
    why: 'One query returns the tickets and another returns the users. Build a map by user ID to attach the results without repeated lookups.',
  },
  {
    id: 'optimistic', topic: 'Frontend', title: 'Rolling back an optimistic update',
    concept: 'An optimistic update changes the screen before a write finishes. The rollback must account for work that happened while the request was pending.',
    example: 'A user stars item A and then item B. The request for B succeeds, but A fails. Restoring a snapshot of the entire list erases the successful change to B.',
    question: 'If starring A fails after starring B succeeds, what should the client undo?',
    choices: ['Every pending change', 'The whole list snapshot', 'Only the failed change to A'], answer: 2,
    why: 'Track the affected item and mutation. Revert only that change if still current, then reconcile with the server when needed.',
  },
  {
    id: 'stack', topic: 'DSA patterns', title: 'Remember the unresolved days',
    concept: 'A monotonic stack holds positions that still need an answer. For daily temperatures, keep indices of days waiting for a strictly warmer day.',
    example: 'At 70, 68, 72 degrees, the final day resolves both earlier days. Day one waited two days and day two waited one.',
    question: 'Why does the daily temperatures algorithm stay linear despite a loop that pops many indices?',
    choices: ['A stack can hold only two indices', 'Each index enters and leaves the stack at most once', 'The input is already sorted'], answer: 1,
    why: 'Across the full scan, there are at most n pushes and n pops. A single expensive step can finish work for many earlier steps.',
  },
  {
    id: 'lag', topic: 'System design', title: 'The profile that changed back',
    concept: 'An asynchronous replica can lag behind the primary database. A successful write followed by a read from the replica can briefly show the old value.',
    example: 'A developer updates their display name. The save succeeds, but refreshing immediately loads yesterday’s name from a read replica.',
    question: 'Which route gives a user read-after-write consistency for their profile after a successful edit?',
    choices: ['Read from the primary that committed the edit', 'Choose a replica at random', 'Always wait 100 milliseconds'], answer: 0,
    why: 'The primary has the committed update. To use a replica safely, wait until it has applied the required write position.',
  },
  {
    id: 'inventory', topic: 'Backend', title: 'Selling the last item only once',
    concept: 'Checking availability and updating inventory in separate steps creates a race. Two requests can both read the last unit before either one decrements it.',
    example: 'An atomic update subtracts one only where stock is positive. The application checks how many rows changed before confirming the reservation.',
    question: 'An atomic reservation update with a stock > 0 condition changed zero rows. What is safe to conclude?',
    choices: ['The order was confirmed', 'Another retry will definitely succeed', 'This attempt did not reserve a unit'], answer: 2,
    why: 'No qualifying row was updated. The product might be missing or out of stock, so the caller must handle the unsuccessful reservation.',
  },
  {
    id: 'focus', topic: 'Frontend', title: 'Where does focus go after a dialog?',
    concept: 'Opening a modal temporarily moves keyboard interaction into the dialog. Returning focus when it closes helps someone continue where they left off.',
    example: 'A keyboard user opens an edit dialog from the tenth row of a table and presses Escape. Moving focus back to that row saves them from navigating the whole page again.',
    question: 'After cancelling a dialog, where should focus usually return if the original control still exists?',
    choices: ['The button that opened the dialog', 'The first link in the page header', 'A hidden input in the closed dialog'], answer: 0,
    why: 'The trigger preserves the user’s position. If it was removed, choose the next logical control in that workflow.',
  },
  {
    id: 'bfs', topic: 'DSA patterns', title: 'Mark a node when you enqueue it',
    concept: 'Breadth-first search explores an unweighted graph one layer at a time. The first discovery of a node gives a shortest path from the start.',
    example: 'A links to B and C. Both link to D. If B queues D without marking it seen, C can queue D again before D gets a turn.',
    question: 'When should a standard breadth-first search mark a vertex seen to avoid duplicate queue entries?',
    choices: ['Only when the queue is empty', 'When the vertex is first enqueued', 'When all its neighbors have been processed'], answer: 1,
    why: 'Marking the vertex at discovery prevents another parent from adding it again. Save the parent at that point to reconstruct a shortest path.',
  },
  {
    id: 'slow-consumer', topic: 'System design', title: 'Why a queue keeps growing',
    concept: 'A queue absorbs bursts when a producer briefly outruns its consumers. If the average arrival rate stays above the processing rate, the oldest job keeps getting older.',
    example: 'Workers process 80 jobs a second while 100 arrive every second. A larger buffer delays overflow, but each minute adds another 1,200 waiting jobs.',
    question: 'What happens to a queue receiving 100 jobs per second if workers continuously handle 80 per second for five minutes?',
    choices: ['It drains completely', 'It gains 100 jobs', 'It gains 6,000 jobs'], answer: 2,
    why: 'The gap is 20 jobs per second for 300 seconds. Increase sustainable processing capacity or limit incoming work to stop the backlog growing.',
  },
  {
    id: 'outbox', topic: 'Backend', title: 'A write succeeds and the event disappears',
    concept: 'Saving an order and publishing an event to a separate broker creates a failure window. A process can stop after committing the order but before publishing the event.',
    example: 'Write an outbox row alongside the order in the same database transaction. A relay later reads that row and publishes the event.',
    question: 'Why should consumers still tolerate duplicates when a transactional outbox is used?',
    choices: ['A relay can publish and then crash before recording success', 'The order is always stored twice', 'The database cannot roll back inserts'], answer: 0,
    why: 'The relay may retry the same event after a crash. A stable event ID lets the consumer recognize work it already applied.',
  },
  {
    id: 'virtual-list', topic: 'Frontend', title: 'Rendering a very long list',
    concept: 'Rendering thousands of rows at once can make scrolling and updates expensive. Windowing renders the visible rows plus a small buffer above and below.',
    example: 'A log viewer stores 20,000 events. A user sees about 30 lines at once, so the view only mounts a few dozen rows as they scroll.',
    question: 'Which cost does list virtualization directly reduce when all data is already downloaded?',
    choices: ['Database storage', 'The number of mounted DOM elements', 'The size of the original response'], answer: 1,
    why: 'Rendering fewer rows reduces work in the browser. To reduce transfer size, also fetch data in pages or stream it.',
  },
];

const tracks = {
  'Backend engineer': readings.filter(item => item.topic !== 'Frontend'),
  'Frontend engineer': readings.filter(item => item.topic !== 'Backend'),
};

export const readingKey = day => 'revision-read:' + day;
export const readingCardId = lesson => 'daily-reading-' + lesson.id;

export function dailyReading(state, day) {
  const completed = state.events[readingKey(day)];
  const saved = completed && readings.find(item => item.id === completed.lessonId);
  if (saved) return saved;
  const track = tracks[state.preferences.interview?.role] ?? readings;
  const index = Date.parse(day) / 86400000;
  return track[((index % track.length) + track.length) % track.length];
}
