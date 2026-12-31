// The directory and search share route IDs, labels and icons. Primary destinations
// target their owning stack. Other screens stay on the caller's back stack.
export const destinations = {
  TodayHome: ['Today', 'home', 'Daily Focus and study progress'],
  Plans: ['Plans', 'plan', 'Browse, build, and share learning plans'],
  PracticeHome: ['Practice', 'code', 'Problems, attempts, and solutions'],
  ReviewHome: ['Daily Revision', 'review', 'Due flashcards and review history'],
  Roadmaps: ['Learning Roadmaps', 'map', 'Choose the next skill and its prerequisites'],
  Library: ['Learning Library', 'library', 'Keep the references worth revisiting'],
  Projects: ['Build Projects', 'work', 'Milestones and progress'],
  Vault: ['Knowledge Vault', 'pen', 'Private notes'],
  Mentor: ['AI Mentor', 'mentor', 'Get a focused hint or explanation'],
  Feed: ['Tech Feed', 'feed', 'Engineering stories from curated sources'],
  Reels: ['Tech Reels', 'watch', 'Short reads one story at a time'],
  GitHub: ['GitHub Explore', 'repo', 'Find references and pin repositories'],
  ReadingShelf: ['Reading shelf', 'save', 'Revisit saved stories and reading history'],
  Events: ['Community events', 'plan', 'Upcoming developer events'],
  Community: ['Friends & Developers', 'people', 'Developer community and shared plans'],
  Arena: ['Battle Arena', 'battle', 'Challenges and match history'],
  Leaderboard: ['Leaderboard', 'trophy', 'Community rankings'],
  Analytics: ['Growth Analytics', 'chart', 'Study activity and trends'],
  ProfileHome: ['Your Profile', 'profile', 'Edit your profile and privacy'],
  Intelligence: ['Orbit Intelligence', 'mentor', 'Orbit Command, Decision Lab and topic suggestions'],
  Settings: ['Settings', 'settings', 'Appearance, preferences and account'],
};

const rootTabs = { TodayHome: 'Today', PracticeHome: 'Practice', Plans: 'PlansTab', Reels: 'ReelsTab' };
export function destination(navigation, name, params) {
  const tab = rootTabs[name];
  if (tab) navigation.getParent()?.navigate(tab, { screen: name, params, pop: true });
  else navigation.navigate(name, params);
}
