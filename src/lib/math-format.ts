export const ARABIC_LETTERS = ['أ', 'ب', 'ج', 'د'] as const;
export const LATIN_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function getOptionLetters(direction?: 'rtl' | 'ltr'): readonly string[] {
  return direction === 'ltr' ? LATIN_LETTERS : ARABIC_LETTERS;
}

export function formatNum(value: string | number, direction?: 'rtl' | 'ltr'): string {
  return direction === 'ltr' ? String(value) : toArabicDigits(value);
}

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function toArabicDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => AR_DIGITS[Number(digit)] ?? digit);
}

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatArabicDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function resultMessage(percentage: number): string {
  if (percentage >= 90) return 'ممتاز! مستوى رائع 🌟';
  if (percentage >= 75) return 'جيد جداً، استمر 👏';
  if (percentage >= 50) return 'جيد، راجع الأسئلة التي أخطأت فيها';
  return 'تحتاج إلى مزيد من المراجعة، وستتحسن بالتدريب 💪';
}

export function generateSlug(title: string, uniqueSuffix?: string): string {
  const ascii = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const suffix = uniqueSuffix ?? Math.random().toString(36).slice(2, 8);
  if (ascii.length >= 3) {
    return `${ascii.slice(0, 32)}-${suffix}`;
  }
  return `exam-${suffix}`;
}

export function csvCell(value: string | number | boolean): string {
  const raw = String(value);
  // Mitigate spreadsheet formula injection when teachers open CSV in Excel
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export type MathNode =
  | { type: 'text'; value: string }
  | { type: 'fr'; num: MathNode[]; den: MathNode[] }
  | { type: 'mx'; whole: MathNode[]; num: MathNode[]; den: MathNode[] }
  | { type: 'rt'; radicand: MathNode[] }
  | { type: 'nrt'; index: MathNode[]; radicand: MathNode[] }
  | { type: 'sup'; content: MathNode[] }
  | { type: 'ng'; content: MathNode[] };

function findMatchingClose(input: string, openIndex: number): number {
  let depth = 1;
  let i = openIndex + 2;
  while (i < input.length - 1) {
    if (input[i] === '[' && input[i + 1] === '[') {
      depth += 1;
      i += 2;
      continue;
    }
    if (input[i] === ']' && input[i + 1] === ']') {
      depth -= 1;
      if (depth === 0) return i;
      i += 2;
      continue;
    }
    i += 1;
  }
  return -1;
}

function splitTopLevelPipes(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  let i = 0;

  while (i < body.length) {
    if (body[i] === '[' && body[i + 1] === '[') {
      depth += 1;
      i += 2;
      continue;
    }
    if (body[i] === ']' && body[i + 1] === ']') {
      if (depth > 0) depth -= 1;
      i += 2;
      continue;
    }
    if (body[i] === '|' && depth === 0) {
      parts.push(body.slice(start, i));
      start = i + 1;
    }
    i += 1;
  }

  parts.push(body.slice(start));
  return parts;
}

export function parseMathTokens(input: string): MathNode[] {
  const nodes: MathNode[] = [];
  let buffer = '';
  let i = 0;

  const flushText = () => {
    if (buffer.length > 0) {
      nodes.push({ type: 'text', value: buffer });
      buffer = '';
    }
  };

  while (i < input.length) {
    if (input[i] === '[' && input[i + 1] === '[') {
      const closeIndex = findMatchingClose(input, i);
      if (closeIndex === -1) {
        buffer += input.slice(i);
        break;
      }

      const inner = input.slice(i + 2, closeIndex);
      const colonIndex = inner.indexOf(':');
      if (colonIndex === -1) {
        buffer += input.slice(i, closeIndex + 2);
        i = closeIndex + 2;
        continue;
      }

      const tag = inner.slice(0, colonIndex).trim();
      const body = inner.slice(colonIndex + 1);
      const parts = splitTopLevelPipes(body);

      if (tag === 'fr' && parts.length === 2) {
        flushText();
        nodes.push({
          type: 'fr',
          num: parseMathTokens(parts[0]),
          den: parseMathTokens(parts[1]),
        });
        i = closeIndex + 2;
        continue;
      }

      if (tag === 'mx' && parts.length === 3) {
        flushText();
        nodes.push({
          type: 'mx',
          whole: parseMathTokens(parts[0]),
          num: parseMathTokens(parts[1]),
          den: parseMathTokens(parts[2]),
        });
        i = closeIndex + 2;
        continue;
      }

      if (tag === 'rt' && parts.length >= 1) {
        flushText();
        nodes.push({
          type: 'rt',
          radicand: parseMathTokens(body),
        });
        i = closeIndex + 2;
        continue;
      }

      if (tag === 'nrt' && parts.length === 2) {
        flushText();
        nodes.push({
          type: 'nrt',
          index: parseMathTokens(parts[0]),
          radicand: parseMathTokens(parts[1]),
        });
        i = closeIndex + 2;
        continue;
      }

      if (tag === 'sup' && parts.length >= 1) {
        flushText();
        nodes.push({
          type: 'sup',
          content: parseMathTokens(body),
        });
        i = closeIndex + 2;
        continue;
      }

      if (tag === 'ng' && parts.length >= 1) {
        flushText();
        nodes.push({
          type: 'ng',
          content: parseMathTokens(body),
        });
        i = closeIndex + 2;
        continue;
      }

      buffer += input.slice(i, closeIndex + 2);
      i = closeIndex + 2;
      continue;
    }

    buffer += input[i];
    i += 1;
  }

  flushText();
  return nodes;
}

/**
 * Plain-text representation for CSV exports and accessibility labels.
 */
export function mathToPlainText(input: string): string {
  const render = (nodes: MathNode[]): string =>
    nodes
      .map((node) => {
        switch (node.type) {
          case 'text':
            return node.value;
          case 'fr':
            return `(${render(node.num)}/${render(node.den)})`;
          case 'mx':
            return `${render(node.whole)}(${render(node.num)}/${render(node.den)})`;
          case 'rt':
            return `√(${render(node.radicand)})`;
          case 'nrt':
            return `${render(node.index)}√(${render(node.radicand)})`;
          case 'sup':
            return `^(${render(node.content)})`;
          case 'ng':
            return render(node.content);
        }
      })
      .join('');

  return render(parseMathTokens(input));
}
