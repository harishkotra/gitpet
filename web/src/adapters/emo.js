// Emo adapter: commit-message -> emoji reaction.
// Deterministic fallback today; a Desert Ant Labs model can be plugged in
// behind the same interface once its SDK, license and Portal compatibility
// are verified.
const RULES = [
  { re: /\b(fix|fixed|bug|hotfix|patch)\b/i, emoji: '🩹', tone: 'relief' },
  { re: /\b(test|spec|coverage)\b/i, emoji: '🧪', tone: 'focused' },
  { re: /\b(feat|feature|add|new)\b/i, emoji: '✨', tone: 'proud' },
  { re: /\b(refactor|clean|rename|tidy)\b/i, emoji: '🧹', tone: 'calm' },
  { re: /\b(docs?|readme|comment)\b/i, emoji: '📚', tone: 'calm' },
  { re: /\b(perf|fast|speed|optimi)\b/i, emoji: '⚡', tone: 'excited' },
  { re: /\b(revert|rollback|undo)\b/i, emoji: '↩️', tone: 'sheepish' },
  { re: /\b(deploy|release|ship|publish)\b/i, emoji: '🚀', tone: 'excited' },
  { re: /\b(wip|tmp|debug|hack)\b/i, emoji: '🚧', tone: 'busy' },
  { re: /\b(cors|auth|token|security)\b/i, emoji: '🔐', tone: 'suspicious' },
  { re: /\b(css|style|ui|pixel)\b/i, emoji: '🎨', tone: 'delighted' },
];

export function createEmoAdapter() {
  return {
    id: 'emo',
    label: 'Emo',
    status: 'fallback',
    detail:
      'Deterministic commit-message → emoji mapping. The Desert Ant Labs model is not bundled in this build.',
    react(message = '') {
      for (const rule of RULES) if (rule.re.test(message)) return { emoji: rule.emoji, tone: rule.tone };
      return { emoji: '💬', tone: 'curious' };
    },
  };
}
