// Скачивает открытые модели один раз, при сборке. Версии закреплены, файлы сверяются по контрольной сумме.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MODELS = process.env.MODELS_DIR || fileURLToPath(new URL('../models', import.meta.url));
const SETS = {
  embed: ['Xenova/multilingual-e5-small', '761b726dd34fb83930e26aab4e9ac3899aa1fa78', 'onnx/model_int8.onnx'],
  rank: ['onnx-community/bge-reranker-v2-m3-ONNX', '6f5ff65298512715a1e669753bc754d2bc8f367b', 'onnx/model_int8.onnx'],
};
const lockFile = new URL('../models.lock.json', import.meta.url);
const lock: Record<string, string> = existsSync(lockFile) ? JSON.parse(readFileSync(lockFile, 'utf8')) : {};
const jobs = Object.entries(SETS).flatMap(([name, [repo, rev, onnx]]) => [[onnx, 'model.onnx'], ['tokenizer.json', 'tokenizer.json'], ['tokenizer_config.json', 'tokenizer_config.json']].map(async ([from, to]) => {
  const key = `${name}/${to}`;
  const path = join(MODELS, name, to);
  let data = existsSync(path) ? readFileSync(path) : null;
  const sum = (b: Buffer) => createHash('sha256').update(b).digest('hex');
  if (!data || (lock[key] && sum(data) !== lock[key])) {
    const r = await fetch(`https://huggingface.co/${repo}/resolve/${rev}/${from}`);
    if (!r.ok) throw new Error(`${key}: ${r.status}`);
    data = Buffer.from(await r.arrayBuffer());
  }
  if (lock[key] && lock[key] !== sum(data)) throw new Error(`${key}: контрольная сумма не совпала`);
  lock[key] = sum(data);
  mkdirSync(join(MODELS, name), { recursive: true });
  writeFileSync(path, data);
  console.log(key, Math.round(data.length / 1e5) / 10, 'МБ');
}));
await Promise.all(jobs);
if (process.argv.includes('--lock')) writeFileSync(lockFile, `${JSON.stringify(Object.fromEntries(Object.entries(lock).sort()), null, 2)}\n`);
