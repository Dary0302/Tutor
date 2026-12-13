import type { Client } from 'openapi-fetch';
import { z } from 'zod';
import type { paths, components } from './generated/schema';
import {
  decodeResponse,
  enumeration,
  mentorQuestionnaireSchema,
} from './runtime';
const id = z.uuid();
const instant = z.iso.datetime({ offset: true });
const status = enumeration(['Active', 'Completed', 'Terminated']);
const pair = z
  .object({
    id,
    partnerId: id,
    status,
    profile: mentorQuestionnaireSchema.nullish(),
    nextSession: z
      .object({
        id,
        pairId: id,
        startsAt: instant,
        endsAt: instant,
        agenda: z.string(),
      })
      .nullish(),
  })
  .refine((p) => !p.nextSession || p.nextSession.pairId === p.id);
const message = z.object({
  id,
  pairId: id,
  authorId: id,
  text: z.string(),
  createdAt: instant,
});
const dialog = z
  .object({ pairId: id, partnerId: id, status, lastMessage: message.nullish() })
  .refine((d) => !d.lastMessage || d.lastMessage.pairId === d.pairId);
export type Pair = z.infer<typeof pair>;
export type Conversation = z.infer<typeof dialog>;
export type ChatMessage = z.infer<typeof message>;
const decode = (r: { response: Response; data?: unknown; error?: unknown }) =>
  decodeResponse(r.response, r.data ?? r.error);
export function mentorshipApi(client: Client<paths>) {
  return {
    async activePairs(signal: AbortSignal) {
      const r = await client.GET('/api/pairs', { signal, parseAs: 'text' });
      return z
        .array(pair)
        .parse(decode(r))
        .filter((p) => p.status === 0);
    },
    async pairDetails(id: string, signal: AbortSignal) {
      const r = await client.GET('/api/pairs/{id}', {
        params: { path: { id } },
        signal,
        parseAs: 'text',
      });
      return pair.refine((p) => p.id === id).parse(decode(r));
    },
    async endPair(id: string, body: components['schemas']['EndPair']) {
      const r = await client.POST('/api/pairs/{id}/end', {
        params: { path: { id } },
        body,
        parseAs: 'text',
      });
      decode(r);
    },
    async reviewPair(id: string, body: components['schemas']['RateMentor']) {
      const r = await client.POST('/api/pairs/{id}/review', {
        params: { path: { id } },
        body,
        parseAs: 'text',
      });
      decode(r);
    },
    async dialogs(signal: AbortSignal) {
      const r = await client.GET('/api/chats', { signal, parseAs: 'text' });
      return z.array(dialog).parse(decode(r));
    },
    async history(
      id: string,
      offset: number,
      limit: number,
      signal: AbortSignal,
    ) {
      const r = await client.GET('/api/chats/{id}/messages', {
        params: { path: { id }, query: { offset, limit } },
        signal,
        parseAs: 'text',
      });
      return z.array(message.refine((m) => m.pairId === id)).parse(decode(r));
    },
    async sendMessage(id: string, text: string) {
      const r = await client.POST('/api/chats/{id}/messages', {
        params: { path: { id } },
        body: { text },
        parseAs: 'text',
      });
      return message.refine((m) => m.pairId === id).parse(decode(r));
    },
  };
}
