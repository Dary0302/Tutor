import { http, HttpResponse } from 'msw';
import type { MeetingDetails } from '@/shared/api';
import { incomingCount } from './applications';
export const pairId = crypto.randomUUID();
const participants = {
  studentId: crypto.randomUUID(),
  teacherId: crypto.randomUUID(),
};
const records = new Map<string, MeetingDetails>();
export function seedMeeting(input: Partial<MeetingDetails> = {}) {
  const m: MeetingDetails = {
    id: crypto.randomUUID(),
    pairId,
    agenda: 'Практикум',
    participants,
    status: 0,
    partnerName: 'Иван Петров',
    startsAt: new Date(Date.now() + 3600000).toISOString(),
    endsAt: new Date(Date.now() + 7200000).toISOString(),
    ...input,
  };
  records.set(m.id, m);
  return m;
}
export function resetSchedule() {
  records.clear();
  seedMeeting();
}
resetSchedule();
const missing = () => new HttpResponse(null, { status: 404 });
export const scheduleHandlers = [
  http.get('*/api/mentors/me/statistics', () => {
    const all = [...records.values()];
    return HttpResponse.json({
      completedSessions: all.filter((m) => m.status === 1).length,
      activeStudents: 1,
      newApplications: incomingCount(),
      nextSession:
        all
          .filter((m) => m.status === 0 && Date.parse(m.startsAt) > Date.now())
          .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0] ?? null,
    });
  }),
  http.get('*/api/sessions/participants', () =>
    HttpResponse.json([
      {
        pairId,
        studentId: participants.studentId,
        firstName: 'Иван',
        lastName: 'Петров',
      },
    ]),
  ),
  http.get('*/api/sessions', ({ request }) => {
    const q = new URL(request.url).searchParams;
    const from = Date.parse(q.get('From') ?? ''),
      to = Date.parse(q.get('To') ?? '');
    return HttpResponse.json(
      [...records.values()]
        .filter(
          (m) => Date.parse(m.startsAt) >= from && Date.parse(m.startsAt) < to,
        )
        .map((m) => ({
          ...m,
          status: ['Scheduled', 'Completed', 'Cancelled'][m.status],
        })),
    );
  }),
  http.get('*/api/sessions/:id', ({ params }) => {
    const m = records.get(String(params.id));
    return m ? HttpResponse.json(m) : missing();
  }),
  http.post('*/api/sessions', async ({ request }) => {
    const body = (await request.json()) as MeetingDetails;
    return body.pairId === pairId
      ? HttpResponse.json(seedMeeting(body))
      : missing();
  }),
  http.put('*/api/sessions/:id/move', async ({ request, params }) => {
    const m = records.get(String(params.id));
    const body = (await request.json()) as MeetingDetails;
    if (!m || body.pairId !== m.pairId) return missing();
    Object.assign(m, body);
    return new HttpResponse(null, { status: 204 });
  }),
  http.post('*/api/sessions/:id/:action', async ({ params, request }) => {
    const m = records.get(String(params.id));
    if (!m) return missing();
    m.status = params.action === 'complete' ? 1 : 2;
    m.comment = ((await request.json()) as { comment: string | null }).comment;
    return new HttpResponse(null, { status: 204 });
  }),
];
