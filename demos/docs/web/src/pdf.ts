// Загружается, только когда гость выбрал PDF. Сам файл остаётся в браузере, дальше идёт лишь текст
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = worker;

export async function readPdf(data: ArrayBuffer, limit: number): Promise<string> {
  const task = getDocument({ data });
  try {
    const pdf = await task.promise;
    let out = '';
    for (let n = 1; n <= pdf.numPages && out.length <= limit; n++) {
      const { items } = await (await pdf.getPage(n)).getTextContent();
      let y: number | null = null;
      let size = 10;
      for (const item of items) {
        if (!('str' in item)) continue;
        const now = item.transform[5] as number;
        if (item.str.trim()) {
          // Большой просвет между строками — новый абзац
          if (y !== null && Math.abs(y - now) > size * 1.9) out += '\n\n';
          y = now;
          size = item.height || size;
        }
        out += item.str + (item.hasEOL ? '\n' : '');
      }
      out += '\n';
    }
    return out;
  } finally { await task.destroy(); }
}
