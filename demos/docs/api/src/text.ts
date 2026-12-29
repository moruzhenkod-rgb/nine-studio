export type Section = { title: string; sentences: string[] };
export type Doc = { id: string; title: string; sections: Section[] };

const LONG = 500;
// После этих сокращений предложение не заканчивается
const SHORT = /(?:^|[\s(])(?:z\.\s?B|d\.\s?h|u\.\s?a|bzw|ca|Nr|Abs|Art|Str|Dr|Prof|inkl|ggf|evtl|e\.\s?g|i\.\s?e|approx|Mr|Mrs|Ms|vs|т\.\s?е|т\.\s?к|т\.\s?д|т\.\s?п|г|ул|д|ст|п|руб|стр|см|др|проф|\p{L})\.$/u;
// «31. März», «am 3. und 4.»: точка после числа, а не конец предложения
const DATE = /^(?:\p{Ll}|Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)/u;

export function sentences(text: string): string[] {
  const parts: string[] = [];
  for (const { segment } of new Intl.Segmenter('ru', { granularity: 'sentence' }).segment(text.replace(/\s+/g, ' ').trim())) {
    const s = segment.trim();
    if (!s) continue;
    const last = parts.at(-1);
    if (last !== undefined && (SHORT.test(last) || (/(?:^|\s)\d{1,2}\.$/.test(last) && DATE.test(s)) || !/[\p{L}\d]/u.test(s))) parts[parts.length - 1] = `${last} ${s}`;
    else parts.push(s);
  }
  // Очень длинный кусок без точек режем по словам, иначе модель увидит только его начало
  return parts.flatMap((s) => (s.length <= LONG ? [s] : s.match(new RegExp(`.{1,${LONG}}(?:\\s|$)|.{1,${LONG}}`, 'gu'))!.map((x) => x.trim()).filter(Boolean)));
}

/** «# Название», «## Раздел», ниже текст */
export function fromMarkdown(id: string, source: string): Doc {
  const doc: Doc = { id, title: id, sections: [] };
  for (const line of source.split(/\r?\n/)) {
    if (line.startsWith('# ')) doc.title = line.slice(2).trim();
    else if (line.startsWith('## ')) doc.sections.push({ title: line.slice(3).trim(), sentences: [] });
    else if (line.trim()) doc.sections.at(-1)!.sentences.push(...sentences(line));
  }
  return doc;
}

/** Текст гостя: заголовками считаем строки с # и короткие отдельные строки без точки в конце */
export function fromText(id: string, title: string, source: string): Doc {
  const doc: Doc = { id, title, sections: [] };
  let head = '';
  let used = true;
  const put = (text: string) => {
    for (const s of sentences(text)) {
      const last = doc.sections.at(-1);
      if (!last || !used || last.sentences.length >= 8) doc.sections.push({ title: head, sentences: [s] });
      else last.sentences.push(s);
      used = true;
    }
  };
  for (const block of source.replace(/\r/g, '').replace(/-\n(?=\p{Ll})/gu, '').split(/\n\s*\n/)) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    while (lines.length && (/^#{1,6}\s/.test(lines[0]) || (lines[0].length <= 70 && /^[\p{Lu}\d§]/u.test(lines[0]) && !/[.!?;:,]$/.test(lines[0]) && (lines.length === 1 || /^[\p{Lu}]/u.test(lines[1]))))) {
      head = lines.shift()!.replace(/^#{1,6}\s+/, '').slice(0, 120);
      used = false;
    }
    // Пункты списка — отдельные мысли, обычные переносы строк — нет
    put(lines.map((l) => l.replace(/^[-*•–]\s+/, '\u0000')).join(' ').split('\u0000').length > 1
      ? '' : lines.join(' '));
    for (const item of lines.some((l) => /^[-*•–]\s/.test(l)) ? lines.join('\n').split(/\n?[-*•–]\s+/) : []) if (item.trim()) put(item.replace(/\n/g, ' '));
  }
  if (!used && !doc.sections.length && head) doc.sections.push({ title: '', sentences: [head] });
  return doc;
}
