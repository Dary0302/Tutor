import { invalidateRewards } from '@/entities/gamification';
import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/entities/session';
import { ApiError, type Meeting } from '@/shared/api';
import { Button, Input } from '@/shared/ui';

export const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const pad = (n: number) => String(n).padStart(2, '0');
export const dateKey = (d: Date) =>
  [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-');
export const monthKey = (d: Date) => dateKey(d).slice(0, 7);
export const clock = (d: Date) => pad(d.getHours()) + ':' + pad(d.getMinutes());
export const displayDate = (s: string) =>
  new Date(s).toLocaleDateString('ru-RU');
export const duration = (m: Meeting) =>
  Math.round((Date.parse(m.endsAt) - Date.parse(m.startsAt)) / 60000);
export function interval(m: Meeting) {
  const start = new Date(m.startsAt),
    end = new Date(m.endsAt);
  return (
    clock(start) +
    '–' +
    (dateKey(start) === dateKey(end) ? '' : displayDate(m.endsAt) + ' ') +
    clock(end)
  );
}
export const statuses = ['Запланирована', 'Проведена', 'Отменена'];
export const linkTo = (m: Meeting) =>
  '/session?id=' + m.id + '&month=' + monthKey(new Date(m.startsAt));
export function useSchedule(mentorOnly = false) {
  const {
    data,
    service: { api },
  } = useSession();
  const mentor = data?.role === 1;
  const people = useQuery({
    queryKey: ['schedule', 'participants', data?.id, mentor],
    enabled: mentor || (!mentorOnly && data?.role === 0),
    queryFn: ({ signal }) => api.schedulePeople(mentor, signal),
    retry: false,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  });
  function name(pairId: string) {
    const p = people.data?.find((p) => p.pairId === pairId);
    return (
      [p?.firstName, p?.lastName].filter(Boolean).join(' ') ||
      (mentor ? 'Подопечный' : 'Наставник')
    );
  }
  return { data, api, mentor, people, name };
}
export function useSave() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (save: () => Promise<void>) => save(),
    retry: false,
    onSuccess: () => invalidateRewards(cache),
    onSettled: () => cache.invalidateQueries({ queryKey: ['schedule'] }),
  });
}
export function useDeadline(instant?: string) {
  const [, refresh] = useState(0);
  useEffect(() => {
    if (!instant) return;
    const timestamp = Date.parse(instant);
    let timer: ReturnType<typeof setTimeout>;
    function check() {
      const remaining = timestamp - Date.now();
      if (remaining > 0)
        timer = setTimeout(check, Math.min(remaining + 10, 2147483647));
      else refresh((v) => v + 1);
    }
    check();
    return () => clearTimeout(timer);
  }, [instant]);
}
export function Failure({
  error,
  retry,
}: {
  error: unknown;
  retry?: () => void;
}) {
  let message = 'Не удалось выполнить запрос. Попробуйте ещё раз.';
  if (error instanceof ApiError) {
    if (error.status === 404 || error.status === 403)
      message = 'Нет доступа или запись больше не существует.';
    else if (error.status === 409)
      message =
        'Время занято или состояние встречи изменилось. Проверьте расписание.';
    else
      message = Object.values(error.fields).flat().join(' ') || error.message;
  }
  return (
    <div role="alert">
      {message}{' '}
      {retry && (
        <Button variant="secondary" onClick={retry}>
          Повторить
        </Button>
      )}
    </div>
  );
}
export function TimeFields({
  date,
  onDate,
  meeting,
}: {
  date: string;
  onDate: (value: string) => void;
  meeting?: Meeting;
}) {
  return (
    <>
      <Input
        label={meeting ? 'Дата *' : 'Дата'}
        type="date"
        name="date"
        required
        min={dateKey(new Date())}
        value={date}
        onChange={(e) => onDate(e.target.value)}
      />
      <div className="schedule-times">
        <Input
          label={meeting ? 'Начало *' : 'Время начала'}
          type="time"
          required
          name="start"
          defaultValue={meeting ? clock(new Date(meeting.startsAt)) : ''}
        />
        <Input
          label={meeting ? 'Окончание *' : 'Время конца'}
          type="time"
          required
          name="end"
          defaultValue={meeting ? clock(new Date(meeting.endsAt)) : ''}
        />
      </div>
    </>
  );
}
export function timeRange(form: FormData) {
  const date = form.get('date');
  const start = new Date(date + 'T' + form.get('start')),
    end = new Date(date + 'T' + form.get('end'));
  if (
    !Number.isFinite(+start) ||
    !Number.isFinite(+end) ||
    clock(start) !== form.get('start') ||
    clock(end) !== form.get('end')
  )
    return 'Проверьте дату и время встречи.';
  if (+start <= Date.now()) return 'Сессия должна начинаться в будущем.';
  if (end <= start) return 'Окончание должно быть позже начала';
  return { startsAt: start.toISOString(), endsAt: end.toISOString() };
}
