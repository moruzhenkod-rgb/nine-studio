// Отдельный процесс второй модели, см. judge() в model.ts
import { open } from './model.ts';

const model = await open('rank');
process.on('message', async ({ id, question, texts }: { id: number; question: string; texts: string[] }) => {
  try {
    const { data } = await model.run(texts.map((t) => model.encode(question, t)));
    process.send!({ id, scores: Array.from(data) });
  } catch (e) { process.send!({ id, error: e instanceof Error ? e.message : String(e) }); }
});
process.on('disconnect', () => process.exit(0));
