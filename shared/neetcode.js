import neetcode from './neetcode.json' with { type: 'json' };

const neetcodeGroups = Object.entries(neetcode.topics).map(([topic, rows]) => ({
  topic, prerequisites: neetcode.prerequisites[topic] ?? [],
  problems: rows.map(([id, title, difficulty, neetcodeSlug, memberships]) => ({
    id, title, topic, difficulty, neetcodeSlug, memberships,
    url: `https://leetcode.com/problems/${id}/`,
    neetcodeURL: neetcodeSlug ? `https://neetcode.io/problems/${neetcodeSlug}/question` : undefined,
  })),
}));
const coreSkills = Object.entries(neetcode.coreSkills).map(([topic, rows]) => ({
  topic, prerequisites: [],
  problems: rows.map(([neetcodeSlug, title, difficulty]) => ({
    id: `neetcode-${neetcodeSlug.toLowerCase()}`, title, topic, difficulty, neetcodeSlug, neetcodeOnly: true,
    url: `https://neetcode.io/problems/${neetcodeSlug}/question`,
  })),
}));

// The catalog uses one membership bit for each curated DSA collection.
export const neetcodeCollections = [
  ['blind75', 'Blind 75', 1], ['neetcode150', 'NeetCode 150', 2], ['neetcode250', 'NeetCode 250', 4],
  ['allNC', 'NeetCode All', 0], ['coreSkills', 'Core Skills', 0],
].map(([id, name, mask]) => {
  const source = id === 'coreSkills' ? coreSkills : neetcodeGroups;
  const groups = mask ? source.map(group => ({
    ...group, problems: group.problems.filter(problem => problem.memberships & mask),
  })).filter(group => group.problems.length) : source;
  return { id, name, groups, problems: groups.flatMap(group => group.problems), url: `https://neetcode.io/practice/practice/${id}` };
});
export const neetcodeCollection = id => neetcodeCollections.find(item => item.id === id) ?? neetcodeCollections[1];
const neetcodeProblems = [...neetcodeCollection('allNC').problems, ...neetcodeCollection('coreSkills').problems];
export const neetcodeProblemById = new Map(neetcodeProblems.map(item => [item.id, item]));
export const neetcodeIdBySlug = new Map(neetcodeProblems.filter(item => item.neetcodeSlug).map(item => [item.neetcodeSlug.toLowerCase(), item.id]));
