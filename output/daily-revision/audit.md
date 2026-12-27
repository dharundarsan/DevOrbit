# Daily Revision walkthrough

The goal is to finish something useful during a short break, including on days when nothing is due. The walkthrough used an isolated account with a practice suggestion, one Vault note and two legacy copies of a linked card. The Expo preview used a guest workspace.

## Original experience

1. **Open Daily Revision — confusing.** The prominent zero counted problems only. The page directed the learner to add a suggestion before reviewing, even with a card ready. Import controls occupied space that could hold a lesson.

![Original problem dashboard showing zero due](01-before.jpg)

2. **Find saved material — inconsistent.** The reveal action was clear. Two levels of tabs hid the question and the linked copies inflated its count to two.

![Two flashcards reported for one question](02-before-cards.jpg)

3. **Rate recall — incomplete.** Four small buttons made a quick choice possible but hid its effect on scheduling. The original note was out of reach. The controls looked difficult to tap on small screens.

![Original answer and ratings](03-before-answer.jpg)

## Implemented experience

4. **Start reading — verified.** A practical concept and example are available without importing anything. The same account shows one due card. A suggestion can be queued immediately, with full management under Problems.

![Daily reading and unified review queue](04-reading.jpg)

5. **Check understanding — verified.** Choosing a wrong answer identifies both choices with text and icons and explains the principle. The optional flashcard comes back tomorrow. Reloading kept the first response and its saved card.

![Answer explanation and tomorrow’s reading](05-feedback.jpg)

6. **Recall a problem — verified.** Adding Two Sum produced a four-minute round with one problem and one flashcard. Dates under each rating show the effect of the choice. An existing plan link still opens the requested problem directly.

![Problem explanation and four scheduling choices](06-session.jpg)

7. **Finish the round — verified.** Two reviews cleared the queue. A preview of a future card kept its date unchanged. The weekly strip counts unique days with a check or a rating.

![Round recap with saved dates](07-complete.jpg)

8. **Use a phone — verified in a browser.** At 390 pixels, feedback and the follow-up action scroll into view above the fixed navigation. Answer choices include icons, selected state and a text verdict.

![Phone feedback and optional save](08-phone.jpg)

9. **Resume in the mobile app — verified using the Expo web export.** After returning through Today in the same guest workspace, the correct response and next-day card persisted.

![Mobile reading and answer](09-mobile-app.jpg)

## What to measure next

Compare the percentage of first-time readers who complete another check or review on a different day within seven days. Track how often people return for a saved question when it becomes due, and how often they finish a short round. Separate people with empty queues from those with existing review material. A visit alone does not demonstrate learning.

The 20 original lessons rotate every 15 days for frontend and backend roles and every 20 days for other profiles. Expand topics where people miss checks or consistently rate recall as difficult. No new tracking, reminders or automatic card creation were enabled.

This walkthrough verifies behavior and layout. It cannot establish a retention improvement, screen-reader compatibility, physical-device behavior or live push delivery. Native device testing and a longer study with returning learners remain open.
