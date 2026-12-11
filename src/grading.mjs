export function grade(score, max) {
  if (!Number.isSafeInteger(max) || max <= 0) throw new RangeError('invalid max');
  if (score === null) return { score: null, mark: null };
  if (!Number.isSafeInteger(score) || score < 0 || score > max) throw new RangeError('invalid score');
  return { score, mark: score === 0 ? '×' : score === max ? '○' : '△' };
}
export function summarize(questions, scores) {
  const byCriterion = Object.create(null);
  const seen = new Set();
  let total = 0, max = 0, graded = 0;
  for (const q of questions) {
    if (typeof q.id !== 'string' || !q.id || seen.has(q.id)) throw new Error('invalid question id');
    if (typeof q.criterion !== 'string' || !q.criterion) throw new Error('invalid criterion');
    seen.add(q.id);
    const s = grade(Object.hasOwn(scores, q.id) ? scores[q.id] : null, q.max).score;
    const c = byCriterion[q.criterion] ??= { earned: 0, max: 0, graded: 0, count: 0 };
    c.max += q.max; c.count++; max += q.max;
    if (s !== null) { total += s; graded++; c.earned += s; c.graded++; }
  }
  for (const key of Object.keys(scores)) if (!seen.has(key)) throw new Error('unknown question');
  const complete = questions.length > 0 && graded === questions.length;
  return { total: complete ? total : null, provisional: total, max, graded, complete, byCriterion };
}
