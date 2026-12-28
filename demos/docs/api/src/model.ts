// Две открытые модели работают прямо на сервере, без ключей и внешних сервисов:
// первая (multilingual-e5-small) превращает текст в вектор по смыслу и быстро находит похожие разделы,
// вторая (bge-reranker-v2-m3) читает вопрос вместе с текстом и оценивает, есть ли там ответ.
import { fork, type ChildProcess } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Tokenizer } from '@huggingface/tokenizers';
import ort from 'onnxruntime-node';

const MODELS = process.env.MODELS_DIR || fileURLToPath(new URL('../models', import.meta.url));
const IDLE = Number(process.env.IDLE_MS || 3 * 60_000);
const MAX = 384;
const PAD = 1;

export async function open(name: string) {
  const json = (f: string) => JSON.parse(readFileSync(join(MODELS, name, f), 'utf8'));
  const tokenizer = new Tokenizer(json('tokenizer.json'), json('tokenizer_config.json'));
  // Без предварительной упаковки весов скорость та же, а памяти нужно на четверть меньше
  const s = await ort.InferenceSession.create(join(MODELS, name, 'model.onnx'), { intraOpNumThreads: Number(process.env.THREADS || 2), interOpNumThreads: 1, enableCpuMemArena: false, enableMemPattern: false, extra: { session: { disable_prepacking: '1' } } });

  async function run(rows: number[][]) {
    const width = Math.max(...rows.map((r) => r.length));
    const ids = new BigInt64Array(rows.length * width).fill(BigInt(PAD));
    const mask = new BigInt64Array(rows.length * width);
    rows.forEach((r, i) => r.forEach((id, j) => { ids[i * width + j] = BigInt(id); mask[i * width + j] = 1n; }));
    const dims = [rows.length, width];
    const feeds: Record<string, ort.Tensor> = { input_ids: new ort.Tensor('int64', ids, dims), attention_mask: new ort.Tensor('int64', mask, dims) };
    if (s.inputNames.includes('token_type_ids')) feeds.token_type_ids = new ort.Tensor('int64', new BigInt64Array(rows.length * width), dims);
    const out = (await s.run(feeds))[s.outputNames[0]];
    return { data: out.data as Float32Array, dims: out.dims as number[], width };
  }
  const cut = (ids: number[]) => (ids.length > MAX ? [...ids.slice(0, MAX - 1), ids.at(-1)!] : ids);
  return { run, encode: (a: string, b?: string) => cut(tokenizer.encode(a, b === undefined ? {} : { text_pair: b }).ids) };
}

/** Большая модель живёт в отдельном процессе: в простое он завершается и отдаёт память целиком */
function judge() {
  let child: ChildProcess | null = null;
  let timer: NodeJS.Timeout | undefined;
  let last = 0;
  const jobs = new Map<number, { ok: (v: number[]) => void; no: (e: Error) => void }>();
  function wake() {
    clearTimeout(timer);
    timer = setTimeout(() => { if (jobs.size) wake(); else { const c = child; child = null; c?.kill(); } }, IDLE);
    timer.unref();
    if (child) return child;
    const c = fork(fileURLToPath(new URL('./judge.ts', import.meta.url)));
    c.on('message', (m: { id: number; scores?: number[]; error?: string }) => {
      const job = jobs.get(m.id);
      jobs.delete(m.id);
      if (m.scores) job?.ok(m.scores); else job?.no(new Error(m.error));
    });
    const gone = () => {
      if (child !== c) return;
      child = null;
      for (const job of jobs.values()) job.no(new Error('Модель остановилась'));
      jobs.clear();
    };
    c.on('exit', gone);
    c.on('error', gone);
    child = c;
    return c;
  }
  return {
    wake,
    awake: () => child !== null,
    rank: (question: string, texts: string[]) => new Promise<number[]>((ok, no) => { const id = ++last; const c = wake(); jobs.set(id, { ok, no }); c.send({ id, question, texts }); }),
    stop: () => { child?.kill(); },
  };
}

export async function loadModels() {
  const near = await open('embed');
  const second = judge();

  /** Векторы единичной длины: их скалярное произведение показывает близость по смыслу */
  async function embed(texts: string[], kind: 'query' | 'passage'): Promise<Float32Array[]> {
    const rows = texts.map((t) => near.encode(`${kind}: ${t}`));
    const { data, dims, width } = await near.run(rows);
    const size = dims[2];
    return rows.map((ids, n) => {
      const v = new Float32Array(size);
      for (let j = 0; j < ids.length; j++) for (let k = 0; k < size; k++) v[k] += data[(n * width + j) * size + k];
      const len = Math.hypot(...v) || 1;
      return v.map((x) => x / len);
    });
  }

  return {
    embed,
    /** Чем больше число, тем вероятнее, что в тексте есть ответ на вопрос */
    rank: async (question: string, texts: string[]) => (texts.length ? second.rank(question, texts) : []),
    warm: () => { second.wake(); },
    awake: second.awake,
    stop: second.stop,
  };
}
export type Models = Pick<Awaited<ReturnType<typeof loadModels>>, 'embed' | 'rank'>;
