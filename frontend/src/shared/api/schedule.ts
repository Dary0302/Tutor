import type { Client } from 'openapi-fetch';
import { z } from 'zod';
import type { paths } from './generated/schema';
import { decodeResponse, enumeration } from './runtime';

const id = z.uuid();
const instant = z.iso.datetime({ offset: true });
const meeting = z.object({
  id,
  pairId: id,
  agenda: z.string(),
  startsAt: instant,
  endsAt: instant,
  status: enumeration(['Scheduled', 'Completed', 'Cancelled']),
  partnerName: z.string().nullish(),
});
const details = meeting.extend({
  comment: z.string().nullish(),
  cancelledAt: instant.nullish(),
  participants: z.object({ studentId: id, teacherId: id }),
});
const count = z.number().int().nonnegative();
const stats = z.object({
  activeStudents: count,
  completedSessions: count,
  newApplications: count,
  nextSession: meeting.nullish(),
});
const names = {
  firstName: z.string().nullish(),
  lastName: z.string().nullish(),
};
const participant = z.object({ pairId: id, studentId: id, ...names });
const pair = z.object({
  id,
  profile: z
    .object({
      ...names,
      city: z.string().nullish(),
      education: z.string().nullish(),
      goalDescription: z.string().nullish(),
    })
    .nullish(),
});
export type Meeting = z.infer<typeof meeting>;
export type MeetingDetails = z.infer<typeof details>;
type Interval = Pick<Meeting, 'pairId' | 'startsAt' | 'endsAt'>;
const decode = (r: { response: Response; data?: unknown; error?: unknown }) =>
  decodeResponse(r.response, r.data ?? r.error);
export function scheduleApi(client: Client<paths>) {
  return {
    async mentorStats(signal: AbortSignal) {
      return stats.parse(
        decode(
          await client.GET('/api/mentors/me/statistics', {
            signal,
            parseAs: 'text',
          }),
        ),
      );
    },
    async schedulePeople(mentor: boolean, signal: AbortSignal) {
      if (mentor)
        return z.array(participant).parse(
          decode(
            await client.GET('/api/sessions/participants', {
              signal,
              parseAs: 'text',
            }),
          ),
        );
      return z
        .array(pair)
        .parse(
          decode(await client.GET('/api/pairs', { signal, parseAs: 'text' })),
        )
        .map((p) => ({
          pairId: p.id,
          firstName: p.profile?.firstName,
          lastName: p.profile?.lastName,
          profile: p.profile,
        }));
    },
    async meetings(From: string, To: string, signal: AbortSignal) {
      return z.array(meeting).parse(
        decode(
          await client.GET('/api/sessions', {
            params: { query: { From, To } },
            signal,
            parseAs: 'text',
          }),
        ),
      );
    },
    async meeting(id: string, signal: AbortSignal) {
      return details
        .refine((m) => m.id === id)
        .parse(
          decode(
            await client.GET('/api/sessions/{id}', {
              params: { path: { id } },
              signal,
              parseAs: 'text',
            }),
          ),
        );
    },
    async schedule(body: Interval & { agenda: string }) {
      return meeting.parse(
        decode(await client.POST('/api/sessions', { body, parseAs: 'text' })),
      );
    },
    async moveMeeting(sessionId: string, body: Interval) {
      decode(
        await client.PUT('/api/sessions/{sessionId}/move', {
          params: { path: { sessionId } },
          body,
          parseAs: 'text',
        }),
      );
    },
    async cancelMeeting(sessionId: string, comment: string) {
      decode(
        await client.POST('/api/sessions/{sessionId}/cancel', {
          params: { path: { sessionId } },
          body: { comment: comment || null },
          parseAs: 'text',
        }),
      );
    },
    async completeMeeting(SessionId: string, comment: string) {
      decode(
        await client.POST('/api/sessions/{SessionId}/complete', {
          params: { path: { SessionId } },
          body: { comment: comment || null },
          parseAs: 'text',
        }),
      );
    },
  };
}
