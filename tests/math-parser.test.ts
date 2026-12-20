import assert from 'node:assert/strict';
import test from 'node:test';
import {
  csvCell,
  generateSlug,
  mathToPlainText,
  parseMathTokens,
  type MathNode,
} from '../src/lib/math-format.ts';
import { buildSeedExam } from '../src/lib/seed.ts';

function collectText(nodes: MathNode[]): string[] {
  const out: string[] = [];
  for (const node of nodes) {
    if (node.type === 'text') out.push(node.value);
    else if (node.type === 'fr') out.push(...collectText(node.num), ...collectText(node.den));
    else if (node.type === 'mx')
      out.push(...collectText(node.whole), ...collectText(node.num), ...collectText(node.den));
    else if (node.type === 'rt') out.push(...collectText(node.radicand));
    else if (node.type === 'nrt') out.push(...collectText(node.index), ...collectText(node.radicand));
    else if (node.type === 'sup' || node.type === 'ng') out.push(...collectText(node.content));
  }
  return out;
}

test('all 20 seed questions parse cleanly with zero leftover tokens or HTML', () => {
  const exam = buildSeedExam();
  assert.equal(exam.questions.length, 20);
  assert.equal(exam.durationMinutes, 35);

  for (const q of exam.questions) {
    const fields = [q.text, ...q.options, q.solution];
    for (const field of fields) {
      const nodes = parseMathTokens(field);
      const texts = collectText(nodes).join('');
      assert.ok(!texts.includes('[['), `Leftover [[ in ${q.id}: ${field} -> ${texts}`);
      assert.ok(!texts.includes(']]'), `Leftover ]] in ${q.id}: ${field} -> ${texts}`);
      assert.ok(!field.includes('<span'), `Raw HTML span in ${q.id}: ${field}`);
      assert.ok(!field.includes('<svg'), `Raw HTML svg in ${q.id}: ${field}`);
      assert.ok(!field.includes('<sup>'), `Raw HTML sup in ${q.id}: ${field}`);
    }
    assert.ok(q.correctIndex >= 0 && q.correctIndex <= 3);
    assert.equal(q.options.length, 4);
  }
});

test('nested math expressions parse accurately (Q9 and Q10)', () => {
  const nestedRoot = parseMathTokens('[[nrt:٣|[[rt:ب[[sup:١٢]]]]]]');
  assert.equal(nestedRoot.length, 1);
  assert.equal(nestedRoot[0].type, 'nrt');
  if (nestedRoot[0].type === 'nrt') {
    assert.deepEqual(nestedRoot[0].index, [{ type: 'text', value: '٣' }]);
    assert.equal(nestedRoot[0].radicand[0].type, 'rt');
  }

  const plusMinusFrac = parseMathTokens('[[ng:±[[fr:١|٥]]]]');
  assert.equal(plusMinusFrac.length, 1);
  assert.equal(plusMinusFrac[0].type, 'ng');
  assert.equal(mathToPlainText('[[fr:٣|٧]]'), '(3/7)'.replace('3', '٣').replace('7', '٧'));
});

test('incomplete tokens degrade safely as literal text without throwing', () => {
  const broken = parseMathTokens('[[fr:١|٢');
  assert.equal(broken.length, 1);
  assert.equal(broken[0].type, 'text');
});

test('csvCell protects against formula injection and escapes quotes', () => {
  assert.equal(csvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
  assert.equal(csvCell('أحمد "علي"'), `"أحمد ""علي"""`);
});

test('generateSlug creates valid URL-safe slug for Arabic titles', () => {
  const slug = generateSlug('امتحان الجبر', 'abc123');
  assert.equal(slug, 'exam-abc123');
  const enSlug = generateSlug('Algebra Quiz 1', 'xyz789');
  assert.equal(enSlug, 'algebra-quiz-1-xyz789');
});
