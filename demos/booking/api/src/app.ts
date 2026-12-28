import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, type ApolloDriverConfig } from '@nestjs/apollo';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { GraphQLError, type ASTVisitor, type ValidationContext } from 'graphql';
import type { Request } from 'express';
import { BookingResolver, type Ctx } from './booking.resolver.js';

export const PATH = '/api/booking';
const MAX_ROOT_FIELDS = 8;
const MAX_SOCKETS = 200;

/** Не больше восьми операций в одном запросе: иначе лимит по числу запросов легко обойти */
export function fewFields(context: ValidationContext): ASTVisitor {
  let count = 0;
  return {
    Field(_n, _k, _p, _path, ancestors) {
      const depth = ancestors.filter((a) => !Array.isArray(a) && 'kind' in a && a.kind === 'SelectionSet').length;
      if (depth === 1 && ++count === MAX_ROOT_FIELDS + 1) context.reportError(new GraphQLError('Too many operations'));
    },
  };
}

let sockets = 0;
@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      path: PATH,
      autoSchemaFile: true,
      graphiql: false,
      introspection: true, // схема открыта: это демонстрация
      validationRules: [fewFields],
      // Наружу уходят только код и короткое сообщение
      formatError: (e) => ({ message: e.message, extensions: { code: e.extensions?.code ?? 'ERROR' } }),
      subscriptions: {
        'graphql-ws': {
          path: PATH,
          onConnect: (ctx: any) => {
            if (sockets >= MAX_SOCKETS) return false;
            sockets++;
            ctx.extra.counted = true;
            ctx.extra.room = ctx.connectionParams?.room;
            return true;
          },
          onDisconnect: (ctx: any) => { if (ctx.extra.counted) { ctx.extra.counted = false; sockets--; } },
        },
      },
      context: (c: any): Ctx => ({ room: c.extra?.room ?? (c.req as Request | undefined)?.headers?.['x-room'] ?? '' }),
    }),
  ],
  providers: [BookingResolver],
})
export class AppModule {}

export async function createApp() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error', 'warn'], bodyParser: false });
  app.useBodyParser('json', { limit: '20kb' });
  app.disable('x-powered-by');
  app.set('trust proxy', 2); // nginx и сервер сайта
  const hits = new Map<string, { n: number; until: number }>();
  app.use((req: Request, res: any, next: () => void) => {
    if (req.path === '/health') { res.end('ok'); return; }
    const now = Date.now();
    if (hits.size > 5000) for (const [k, v] of hits) if (v.until < now) hits.delete(k);
    const h = hits.get(req.ip ?? '');
    if (!h || h.until < now) hits.set(req.ip ?? '', { n: 1, until: now + 60e3 });
    else if (++h.n > 240) { res.status(429).json({ errors: [{ message: 'SLOW', extensions: { code: 'SLOW' } }] }); return; }
    next();
  });
  app.enableShutdownHooks();
  return app;
}
