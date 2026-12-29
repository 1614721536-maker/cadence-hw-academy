import { sameBoardRevision } from './boardEvidence';
import type { ProductSpec } from './productSpec';
import { numberOf, studioKey } from './studio';

type Save = (id: string, answers: string[]) => void;

// Keep the v54 single draft read-only. New drafts use one ordinary labResponses
// entry per design. A board-level pointer prevents a resistor/capacitor change
// from hiding a risk, even when returning to an older, previously cleared draft.
export function reviewDraft(data: Record<string, string[]>, spec: ProductSpec) {
  const legacy = data[studioKey('review')] ?? [];
  const draftId = (key: string) => 'review:' + key;
  const read = (key: string) => {
    const raw = data[studioKey(draftId(key))] ?? legacy;
    return raw[0] === key ? raw : [];
  };
  const own = read(spec.key);
  const family = (key = '') => spec.ready && sameBoardRevision(key.split('/')[0], spec.board);
  const pointerPrefix = studioKey('review-risk:');
  const existing = spec.ready && Object.keys(data).find(k =>
    k.startsWith(pointerPrefix) && family(k.slice(pointerPrefix.length)));
  const pointer = existing ? existing.slice(studioKey('').length) : 'review-risk:' + spec.board.toUpperCase();
  const tracked = (r: string[]) => r[14] === 'open' || r[14] === 'closed';
  const lastKey = existing ? data[existing]?.[0] : legacy[0];
  const source = family(lastKey) ? read(lastKey) : [];
  const inherited = tracked(source) && source[0] !== spec.key && own[14] !== 'open';
  let answers = own;
  if (inherited) {
    // Keep this variant's own engineering notes. Transfer issue, owner, severity
    // and due date only. Never transfer a submission, proof or sign-off.
    answers = Array.from({length: 17}, (_, i) => own[i] ?? '');
    answers[0] = spec.key;
    for (const i of [9, 10, 15, 16]) answers[i] = source[i] ?? '';
    answers[12] = answers[13] = '';
    answers[14] = 'open';
  }
  function save(next: string[], persist: Save) {
    if (!spec.key || next[0] !== spec.key || (tracked(answers) && !tracked(next))) return;
    persist(draftId(spec.key), next);
    if (spec.ready && tracked(next) && (!existing || lastKey !== spec.key)) persist(pointer, [spec.key]);
  }
  return { answers, inherited, save };
}

// Changes to calculations and rationale do not alter the physical circuit.
export function circuitChanged(before: string[], after: string[]) {
  for (let i = 0; i < 10; i++) {
    const a = before[i] ?? '', b = after[i] ?? '';
    if (a === b || (i >= 1 && i <= 3 && numberOf(a) === numberOf(b))) continue;
    return true;
  }
  return false;
}
