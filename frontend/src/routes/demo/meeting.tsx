import { useSession } from '@/entities/session';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import type { MeetingDetails } from '@/shared/api';
import { Button, Dialog, LoadingState } from '@/shared/ui';
import {
  dateKey,
  monthKey,
  interval,
  Failure,
  statuses,
  linkTo,
  useSchedule,
  zone,
  TimeFields,
  timeRange,
  useSave,
  useDeadline,
  duration,
} from './schedule';

const titles: Record<string, string> = {
  move: 'Перенос сессии',
  cancel: 'Отменить сессию?',
  confirm: 'Подтвердите проведение встречи',
};
function MeetingForm({
  meeting,
  action,
  allowed,
}: {
  meeting: MeetingDetails;
  action: string;
  allowed: boolean;
}) {
  const {
    service: { api },
  } = useSession();
  const save = useSave();
  const navigate = useNavigate();
  const [date, setDate] = useState(dateKey(new Date(meeting.startsAt)));
  const [error, setError] = useState('');
  const move = action === 'move',
    cancel = action === 'cancel';
  if (!allowed && !save.isPending)
    return <p role="alert">Это действие больше недоступно.</p>;
  return (
    <form
      className="flow"
      data-mode={action}
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const comment = String(form.get('comment') ?? '').trim();
        const range = move ? timeRange(form) : undefined;
        if (typeof range === 'string') {
          setError(range);
          return;
        }
        setError('');
        save.mutate(
          async () => {
            if (range)
              await api.moveMeeting(meeting.id, {
                pairId: meeting.pairId,
                ...range,
              });
            else if (cancel) await api.cancelMeeting(meeting.id, comment);
            else await api.completeMeeting(meeting.id, comment);
          },
          {
            onSuccess: () =>
              navigate(
                range ? linkTo({ ...meeting, ...range }) : linkTo(meeting),
                {
                  replace: true,
                },
              ),
          },
        );
      }}
    >
      <fieldset
        className="preview-stack schedule-fields"
        disabled={save.isPending}
      >
        {move ? (
          <>
            <h2>Новое время встречи</h2>
            <TimeFields meeting={meeting} date={date} onDate={setDate} />
          </>
        ) : (
          <>
            {!cancel && (
              <label>
                <input required type="checkbox" /> Встреча состоялась
              </label>
            )}
            <label className="field">
              Комментарий (необязательно)
              <textarea
                className="field__control"
                rows={5}
                name="comment"
                maxLength={2000}
              />
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {save.isError && <Failure error={save.error} />}
        <Button type="submit">
          {move
            ? 'Сохранить новое время'
            : cancel
              ? 'Отменить сессию'
              : 'Подтвердить проведение'}
        </Button>
      </fieldset>
    </form>
  );
}
function ParticipantProfile({
  pairId,
  close,
}: {
  pairId: string;
  close: () => void;
}) {
  const {
    data,
    service: { api },
  } = useSession();
  const query = useQuery({
    queryKey: ['schedule', 'participants', data?.id, false],
    queryFn: ({ signal }) => api.schedulePeople(false, signal),
    retry: false,
  });
  const person = query.data?.find((p) => p.pairId === pairId);
  return (
    <Dialog title="Профиль участника" onClose={close}>
      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <Failure error={query.error} retry={() => void query.refetch()} />
      ) : person && 'profile' in person && person.profile ? (
        <div className="preview-stack">
          <h2>
            {person.firstName} {person.lastName}
          </h2>
          {person.profile.city && <p>{person.profile.city}</p>}
          {person.profile.education && <p>{person.profile.education}</p>}
          {person.profile.goalDescription && (
            <p>{person.profile.goalDescription}</p>
          )}
        </div>
      ) : (
        <p>Профиль не заполнен.</p>
      )}
    </Dialog>
  );
}
export function MeetingRoute() {
  const [profile, setProfile] = useState(false);
  const { data, mentor, api, people, name } = useSchedule();
  const [params] = useSearchParams();
  const id = params.get('id') ?? '';
  const action = mentor ? (params.get('action') ?? '') : '';
  const valid = z.uuid().safeParse(id).success;
  const query = useQuery({
    queryKey: ['schedule', 'details', data?.id, id],
    enabled: !!data && data.role < 2 && valid,
    queryFn: ({ signal }) => api.meeting(id, signal),
    retry: false,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  });
  const m = query.data;
  const future = !!m && Date.parse(m.startsAt) > Date.now();
  const ended = !!m && Date.parse(m.endsAt) <= Date.now();
  useDeadline(
    m?.status === 0 && !ended ? (future ? m.startsAt : m.endsAt) : undefined,
  );
  if (!data) return <Navigate to="/login" replace />;
  if (data.role > 1) return <h1>Доступ запрещён</h1>;
  const active =
    !!m && people.data?.some((p) => p.pairId === m.pairId) && !people.isError;
  const actions =
    mentor && m?.status === 0
      ? future
        ? active
          ? ['move', 'cancel']
          : ['cancel']
        : ended
          ? ['confirm']
          : []
      : [];
  const editing = ['move', 'cancel', 'confirm'].includes(action);
  const back =
    m && !query.isError
      ? editing
        ? linkTo(m)
        : '/calendar?month=' + monthKey(new Date(m.startsAt))
      : '/calendar';
  return (
    <section className={editing ? 'flow' : 'flow meeting-details'}>
      <header>
        <h1>{editing ? titles[action] : 'Детали сессии'}</h1>
        {!editing && (
          <p>Просмотрите информацию о встрече и доступные действия.</p>
        )}
      </header>
      <Link
        className={editing ? undefined : 'button button--secondary'}
        to={back}
      >
        ‹ {editing && m ? 'К деталям сессии' : 'К календарю'}
      </Link>
      {!valid ? (
        <p>Выберите встречу в календаре.</p>
      ) : query.isError ? (
        <Failure error={query.error} retry={() => void query.refetch()} />
      ) : !m ? (
        <LoadingState />
      ) : (
        <div className="two-columns">
          <section className="card flow">
            <h2>
              {editing
                ? m.agenda
                : mentor
                  ? 'Сессия с подопечным'
                  : 'Сессия с наставником'}
            </h2>
            <span className="meeting-status">{statuses[m.status]}</span>
            <h3>Дата и время</h3>
            <strong>
              {new Date(m.startsAt)
                .toLocaleDateString('ru-RU', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })
                .replace(/\s*г\.$/, '')}{' '}
              · {interval(m)}
            </strong>
            <h3>Часовой пояс</h3>
            <strong>
              {zone} · {duration(m)} мин
            </strong>
            {!editing && (
              <>
                <h3>Тема сессии</h3>
                <strong>{m.agenda}</strong>
              </>
            )}
            {m.status !== 0 && m.comment?.trim() && (
              <div>
                <h3>Комментарий наставника</h3>
                <p className="schedule-comment">{m.comment}</p>
              </div>
            )}
            {editing ? (
              people.isPending && action === 'move' ? (
                <LoadingState />
              ) : (
                <MeetingForm
                  key={id + action}
                  meeting={m}
                  action={action}
                  allowed={actions.includes(action)}
                />
              )
            ) : (
              <>
                <div className="actions">
                  <Link
                    className="button button--primary"
                    to={'/chat?id=' + m.pairId}
                  >
                    Написать
                  </Link>
                  {!mentor && future && m.status === 0 && (
                    <Link
                      className="button button--secondary"
                      to={'/chat?id=' + m.pairId}
                    >
                      Обсудить перенос с наставником
                    </Link>
                  )}
                  {actions.map((a) => (
                    <Link
                      className="button button--secondary"
                      data-action={a}
                      key={a}
                      to={linkTo(m) + '&action=' + a}
                    >
                      {a === 'move'
                        ? 'Перенести сессию'
                        : a === 'cancel'
                          ? 'Отменить сессию'
                          : 'Подтвердить проведение'}
                    </Link>
                  ))}
                </div>
                {mentor && m.status === 0 && !ended && (
                  <p>
                    После окончания встречи будет доступно подтверждение
                    проведения.
                  </p>
                )}
              </>
            )}
          </section>
          <aside className="card flow">
            <h2>Участник</h2>
            <strong>{name(m.pairId)}</strong>
            {people.isError && (
              <Failure
                error={people.error}
                retry={() => void people.refetch()}
              />
            )}
            <span>{mentor ? 'Подопечный' : 'Наставник'}</span>
            {mentor ? (
              <Link
                className="button button--secondary"
                to={'/student?id=' + m.pairId}
              >
                Открыть профиль
              </Link>
            ) : (
              <Button variant="secondary" onClick={() => setProfile(true)}>
                Открыть профиль
              </Button>
            )}
            {profile && (
              <ParticipantProfile
                pairId={m.pairId}
                close={() => setProfile(false)}
              />
            )}
            <h2>Подготовка</h2>
            <p>Подготовьте вопросы и материалы к встрече.</p>
            <Link
              className="button button--secondary"
              to={'/goals?pair=' + m.pairId}
            >
              Цели и прогресс
            </Link>
          </aside>
        </div>
      )}
    </section>
  );
}
