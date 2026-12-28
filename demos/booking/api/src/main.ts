import { createApp } from './app.js';

const app = await createApp();
const port = Number(process.env.PORT ?? 3001);
await app.listen(port, process.env.HOST ?? '127.0.0.1');
console.log(`KANTE: расписание на порту ${port}`);
