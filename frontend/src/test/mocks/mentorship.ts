import { http, HttpResponse } from 'msw';
import type { ChatMessage } from '@/shared/api';
import { server } from './server';
import {
  profiles,
  questionnaireFixture,
  mentorQuestionnaireFixture,
} from '../fixtures/api';

export function setupPairs(mentor = false) {
  const records = [
    {
      ...mentorQuestionnaireFixture,
      firstName: 'Александр',
      lastName: 'Иванов',
    },
    mentorQuestionnaireFixture,
  ].map((form, i) => ({
    id: crypto.randomUUID(),
    partnerId: crypto.randomUUID(),
    profile: mentor
      ? { ...questionnaireFixture, firstName: i ? 'Ольга' : 'Анна' }
      : form,
    status: 0,
    messages: [] as ChatMessage[],
  }));
  const first = records[0]!,
    second = records[1]!;
  const submitted: unknown[] = [];
  const fail = (status = 404) => new HttpResponse(null, { status });
  const find = (id: unknown) => records.find((p) => p.id === id);
  server.use(
    http.get('*/api/pairs', () =>
      HttpResponse.json(records.filter((p) => !p.status)),
    ),
    http.get('*/api/pairs/:id', ({ params }) => {
      const p = find(params.id);
      return p ? HttpResponse.json(p) : fail();
    }),
    http.post('*/api/pairs/:id/end', async ({ request, params }) => {
      const p = find(params.id);
      if (!p || p.status) return fail(409);
      const body = (await request.json()) as { reason: number };
      submitted.push(body);
      p.status = body.reason === 0 ? 1 : 2;
      return new HttpResponse(null, { status: 204 });
    }),
    http.post('*/api/pairs/:id/review', async ({ request, params }) => {
      const p = find(params.id);
      if (!p?.status) return fail(409);
      submitted.push(await request.json());
      return new HttpResponse(null, { status: 204 });
    }),
    http.get('*/api/chats', () =>
      HttpResponse.json(
        records.map((p) => ({
          pairId: p.id,
          partnerId: p.partnerId,
          status: p.status,
          lastMessage: p.messages[0] ?? null,
        })),
      ),
    ),
    http.get('*/api/chats/:id/messages', ({ request, params }) => {
      const p = find(params.id);
      if (!p) return fail();
      const q = new URL(request.url).searchParams;
      const start = Number(q.get('offset'));
      return HttpResponse.json(
        p.messages.slice(start, start + Number(q.get('limit'))),
      );
    }),
    http.post('*/api/chats/:id/messages', async ({ request, params }) => {
      const p = find(params.id);
      if (!p || p.status) return fail(409);
      const { text } = (await request.json()) as { text: string };
      const m = {
        id: crypto.randomUUID(),
        pairId: p.id,
        text,
        authorId: profiles[mentor ? 1 : 0]!.id,
        createdAt: new Date().toISOString(),
      };
      p.messages.unshift(m);
      return HttpResponse.json(m);
    }),
  );
  return { first, second, submitted };
}
