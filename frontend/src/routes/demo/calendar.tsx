import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Button, LoadingState, Select, Input } from '@/shared/ui';
import {
  dateKey,
  monthKey,
  interval,
  displayDate,
  Failure,
  statuses,
  linkTo,
  useSchedule,
  zone,
  TimeFields,
  timeRange,
  useSave,
} from './schedule';

export function CalendarRoute() {
  const { data, api, mentor, name, people } = useSchedule();
  const [params, setParams] = useSearchParams();
  const now = new Date();
  const raw = params.get('month') ?? '';
  const key = /^[1-9]\d{3}-(0[1-9]|1[012])$/.test(raw) ? raw : monthKey(now);
  const month = new Date(key + '-01T00:00');
  const dayAt = (day: number) =>
    new Date(month.getFullYear(), month.getMonth(), day);
  const shift = (step: number) =>
    new Date(month.getFullYear(), month.getMonth() + step, 1);
  const [selection, select] = useState<{ key: string; date: string }>();
  const date =
    selection?.key === key
      ? selection.date
      : key === monthKey(now)
        ? dateKey(now)
        : key + '-01';
  const [error, setError] = useState('');
  const save = useSave();
  function choose(date: string) {
    const target = date.length === 10 ? date.slice(0, 7) : key;
    save.reset();
    select({ key: target, date });
    if (target !== key) setParams({ month: target }, { replace: true });
    setError('');
  }
  const meetings = useQuery({
    queryKey: ['schedule', 'month', data?.id, key],
    enabled: !!data && data.role < 2,
    queryFn: ({ signal }) =>
      api.meetings(month.toISOString(), shift(1).toISOString(), signal),
    retry: false,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  });
  if (!data) return <Navigate to="/login" replace />;
  if (data.role > 1) return <h1>Доступ запрещён</h1>;
  const title =
    month
      .toLocaleDateString('ru', { month: 'long' })
      .replace(/^./, (s) => s.toUpperCase()) +
    ' ' +
    month.getFullYear();
  const events = meetings.isError ? [] : (meetings.data ?? []);
  function changeMonth(step: number) {
    const target = monthKey(shift(step));
    setParams({ month: target });
    select(undefined);
    setError('');
    save.reset();
  }
  return (
    <>
      <h1>Календарь сессий</h1>
      <p className="muted">
        {mentor
          ? 'Планируйте встречи с подопечными'
          : 'Ваши встречи с наставниками'}{' '}
        · Часовой пояс: {zone}
      </p>
      <div className={mentor ? 'two-columns' : 'preview-stack'}>
        <section className="card calendar" aria-label={title}>
          <div className="row">
            <Button
              onClick={() => changeMonth(-1)}
              disabled={save.isPending || key === '1000-01'}
              aria-label="Предыдущий месяц"
            >
              ‹
            </Button>
            <h2>{title}</h2>
            <Button
              onClick={() => changeMonth(1)}
              disabled={save.isPending || key === '9999-12'}
              aria-label="Следующий месяц"
            >
              ›
            </Button>
          </div>
          {meetings.isError ? (
            <Failure
              error={meetings.error}
              retry={() => void meetings.refetch()}
            />
          ) : meetings.isPending ? (
            <LoadingState />
          ) : null}
          <div className="calendar__grid">
            {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((d) => (
              <strong key={d}>{d}</strong>
            ))}
            {Array.from({ length: 42 }, (_, i) => {
              const cell = dayAt(1 + i - ((month.getDay() + 6) % 7)),
                value = dateKey(cell);
              const outside = monthKey(cell) !== key;
              return (
                <div
                  key={value}
                  className={
                    'calendar__day' +
                    (outside
                      ? ' calendar__day--outside'
                      : mentor && date === value
                        ? ' calendar__day--selected'
                        : '')
                  }
                >
                  {mentor && !outside ? (
                    <button
                      className="calendar-date"
                      disabled={save.isPending}
                      aria-pressed={date === value}
                      onClick={() => choose(value)}
                    >
                      {cell.getDate()}
                    </button>
                  ) : (
                    <strong>{cell.getDate()}</strong>
                  )}
                  {!outside &&
                    events
                      .filter((m) => dateKey(new Date(m.startsAt)) === value)
                      .map((m) => (
                        <Link
                          className="calendar__event"
                          key={m.id}
                          to={linkTo(m)}
                        >
                          <strong>{interval(m)}</strong>
                          <span>{m.partnerName || name(m.pairId)}</span>
                          {m.status !== 0 && <span>{statuses[m.status]}</span>}
                        </Link>
                      ))}
                </div>
              );
            })}
          </div>
        </section>
        {mentor && (
          <aside className="card preview-stack">
            <h2>Новая сессия</h2>
            {people.isPending ? (
              <LoadingState />
            ) : people.isError ? (
              <Failure
                error={people.error}
                retry={() => void people.refetch()}
              />
            ) : !people.data.length ? (
              <p>Для планирования нужна активная пара с подопечным.</p>
            ) : (
              <form
                className="preview-stack"
                onChange={() => {
                  if (!save.isPending) save.reset();
                  setError('');
                }}
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget,
                    values = new FormData(form);
                  const range = timeRange(values),
                    agenda = String(values.get('agenda') ?? '').trim();
                  if (typeof range === 'string' || !agenda) {
                    setError(
                      typeof range === 'string'
                        ? range
                        : 'Введите тему сессии.',
                    );
                    return;
                  }
                  setError('');
                  const pairId = String(values.get('pair'));
                  save.mutate(
                    async () => {
                      await api.schedule({ ...range, pairId, agenda });
                    },
                    { onSuccess: () => form.reset() },
                  );
                }}
              >
                <fieldset
                  className="preview-stack schedule-fields"
                  disabled={save.isPending}
                >
                  <Select
                    label="Подопечный"
                    name="pair"
                    required
                    defaultValue=""
                  >
                    <option disabled value="">
                      Выберите подопечного
                    </option>
                    {people.data.map((p, i) => (
                      <option key={p.pairId} value={p.pairId}>
                        {p.firstName || p.lastName
                          ? name(p.pairId)
                          : 'Подопечный ' + (i + 1)}
                      </option>
                    ))}
                  </Select>
                  <TimeFields date={date} onDate={choose} />
                  <Input
                    label="Тема сессии"
                    name="agenda"
                    required
                    maxLength={255}
                  />
                  {error && <p role="alert">{error}</p>}
                  {save.isError && <Failure error={save.error} />}
                  {save.isSuccess && <p role="status">Сессия запланирована.</p>}
                  <Button type="submit">Запланировать</Button>
                </fieldset>
              </form>
            )}
          </aside>
        )}
      </div>
      <h2>Сессии месяца</h2>
      {!meetings.isPending && !meetings.isError && (
        <div className="card">
          <table className="sessions">
            <tbody>
              {!events.length && (
                <tr>
                  <td>На этот месяц сессий нет.</td>
                </tr>
              )}
              {events.map((m) => (
                <tr key={m.id}>
                  <td>{displayDate(m.startsAt)}</td>
                  <td>{interval(m)}</td>
                  <td>{m.partnerName || name(m.pairId)}</td>
                  <td>{m.agenda}</td>
                  <td>{statuses[m.status]}</td>
                  <td>
                    <Link to={linkTo(m)}>Подробнее</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
