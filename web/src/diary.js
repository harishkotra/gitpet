// Daily diary and shareable-card summaries. Facts only; never repo names,
// commit messages or other private event payloads.
import { ITEMS, stageForXp } from '../../shared/constants.js';
import { localDateKey } from '../../shared/rewards.js';
import { dayNumber, recordDiary } from './state.js';

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const pick = (list, seed) => list[seed % list.length];
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function factsForDate(history, dateKey) {
  const counts = {};
  const items = [];
  let xp = 0;
  for (const entry of history ?? []) {
    if (localDateKey(entry.at) !== dateKey) continue;
    counts[entry.type] = (counts[entry.type] ?? 0) + 1;
    xp += entry.xp ?? 0;
    if (entry.item) items.push(entry.item);
  }
  return { date: dateKey, counts, items, xp, totalEvents: Object.values(counts).reduce((a, b) => a + b, 0) };
}

function activityPhrases(counts) {
  const parts = [];
  if (counts.commit) parts.push(`made ${plural(counts.commit, 'commit')}`);
  if (counts.push) parts.push(`pushed to GitHub ${counts.push === 1 ? 'once' : `${counts.push} times`}`);
  if (counts.pr_merged) parts.push(`merged ${plural(counts.pr_merged, 'pull request')}`);
  if (counts.deploy_success) parts.push(`shipped ${plural(counts.deploy_success, 'deployment')}`);
  if (counts.release) parts.push(`published ${plural(counts.release, 'release')}`);
  if (counts.new_repo) parts.push(`started ${plural(counts.new_repo, 'new repository', 'new repositories')}`);
  if (counts.star) parts.push(`got ${plural(counts.star, 'star')} from kind strangers`);
  if (counts.bug_fixed) parts.push(`fixed ${plural(counts.bug_fixed, 'pesky bug')}`);
  if (counts.tests_passed) parts.push(`watched the tests pass`);
  if (counts.build_failed) parts.push(`saw ${counts.build_failed === 1 ? 'a build' : `${counts.build_failed} builds`} fall over`);
  if (counts.tests_failed) parts.push(`saw the tests go red`);
  if (counts.task_completed) parts.push(`finished ${plural(counts.task_completed, 'big task')}`);
  return parts;
}

export function buildDiaryText({ facts, day, stage, mood, items }) {
  const seed = hash(facts.date);
  const counts = facts.counts ?? {};
  const lines = [];

  lines.push(
    pick(
      [
        `Day ${day} of living with my developer.`,
        `Day ${day}. The room is warm and the cursor is blinking.`,
        `Day ${day} with my developer.`,
      ],
      seed,
    ),
  );

  const parts = activityPhrases(counts);
  if (parts.length === 0) {
    lines.push(
      pick(
        [
          'Today was quiet. I rearranged the rug and took a long nap.',
          'No code today. I watched dust float through the lamp light.',
          'A slow day. I practiced my idle animation and thought about snacks.',
        ],
        seed >> 3,
      ),
    );
  } else {
    const lead = parts.length > 4 ? parts.slice(0, 4).join(', ') : parts.slice(0, 4).join(', ');
    const more = parts.length > 4 ? ` Plus ${parts.length - 4} more little victories.` : '';
    lines.push(`Today they ${lead}.${more}`);
  }

  if (counts.build_failed && counts.bug_fixed) {
    lines.push('Something broke, and then they fixed it. I held my breath, then did a little dance.');
  } else if (counts.build_failed) {
    lines.push('I did not like the red text. I sat very close to the screen until it stopped.');
  } else if (counts.bug_fixed) {
    lines.push('A bug was fixed. I feel lighter already.');
  }

  const newItems = [...new Set(items ?? facts.items ?? [])].map((id) => ITEMS[id]?.name).filter(Boolean);
  if (newItems.length) lines.push(`I received ${newItems.join(' and ')}. It goes in the room.`);

  if (stage === 'evolved') lines.push(pick(['I feel taller lately. Maybe it is the experience.', 'My scarf fits now. I am basically a senior pet.'], seed >> 5));
  else if (stage === 'egg') lines.push('I am still an egg, but I can hear the keyboard. It sounds like rain.');

  if (mood === 'worried') lines.push('I kept one eye on the terminal.');
  else if (mood === 'sleepy') lines.push('I think I will nap now.');
  else if (mood === 'excited') lines.push('What a day. I am still buzzing.');
  else lines.push(pick(['Life is good.', 'Same room tomorrow. I hope there are snacks.', 'I am a very lucky little creature.'], seed >> 7));

  return lines.join(' ');
}

export function ensureTodayDiary(state, now = Date.now()) {
  const date = localDateKey(now);
  const facts = factsForDate(state.history, date);
  const day = dayNumber(state, now);
  const stage = stageForXp(state.xp);
  const text = buildDiaryText({
    facts,
    day,
    stage,
    mood: state.mood,
    items: facts.items,
  });
  const entry = {
    date,
    day,
    stage,
    mood: state.mood,
    text,
    facts,
    updatedAt: now,
  };
  return recordDiary(state, entry);
}

/** Sanitized numbers for the achievement card. Nothing identifying. */
export function cardSummary(state, now = Date.now()) {
  const date = localDateKey(now);
  const facts = factsForDate(state.history, date);
  return {
    date,
    day: dayNumber(state, now),
    stage: stageForXp(state.xp),
    xp: state.xp,
    mood: state.mood,
    counts: facts.counts,
    itemCount: state.inventory.length,
    equipped: state.equipped,
  };
}
