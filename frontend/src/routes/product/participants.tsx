import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { useSession } from '@/entities/session';
import { mentorFormat, mentorSlots, mentorDuration } from '@/entities/mentor';
import { ApiError, type Pair } from '@/shared/api';
import { Button, LoadingState } from '@/shared/ui';

export const fresh = {
  retry: false,
  refetchOnMount: 'always',
  refetchOnWindowFocus: 'always',
} as const;
export function usePairs(enabled = true) {
  const {
    data,
    service: { api },
  } = useSession();
  return useQuery({
    ...fresh,
    queryKey: ['pairs', data?.id, 'list'],
    enabled,
    queryFn: ({ signal }) => api.activePairs(signal),
  });
}
export function usePair(id: string, enabled = true) {
  const {
    data,
    service: { api },
  } = useSession();
  return useQuery({
    ...fresh,
    queryKey: ['pairs', data?.id, id],
    enabled,
    queryFn: ({ signal }) => {
      if (!z.uuid().safeParse(id).success)
        throw new ApiError(404, 'Пара не найдена.');
      return api.pairDetails(id, signal);
    },
  });
}
export function Problem({
  error,
  retry,
}: {
  error: unknown;
  retry?: () => void;
}) {
  const inaccessible =
    error instanceof ApiError && [403, 404].includes(error.status);
  return (
    <div role="alert">
      {inaccessible
        ? 'Запись недоступна или не найдена.'
        : error instanceof ApiError
          ? Object.values(error.fields).flat().join(' ') || error.message
          : 'Не удалось получить ответ сервера.'}{' '}
      {retry && !inaccessible && (
        <Button variant="secondary" onClick={retry}>
          Повторить
        </Button>
      )}
    </div>
  );
}
export function partnerName(pair: Pair | undefined, mentor: boolean) {
  return (
    [pair?.profile?.firstName, pair?.profile?.lastName]
      .filter(Boolean)
      .join(' ') || (mentor ? 'Подопечный' : 'Наставник')
  );
}
export function subtitle({ profile: p }: Pair) {
  return p
    ? (p.teacherInfo
        ? [p.teacherInfo.position, p.teacherInfo.placeOfWork]
        : [p.education, p.city]
      )
        .filter(Boolean)
        .join(' · ')
    : 'Анкета не заполнена';
}
export function Avatar({ name }: { name: string }) {
  return (
    <span className="avatar">
      {name
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => s[0])
        .join('')}
    </span>
  );
}
export function CurrentGoal({ id }: { id: string }) {
  const {
    data,
    service: { api },
  } = useSession();
  const goal = useQuery({
    ...fresh,
    queryKey: ['learning', data?.id, id, 'current'],
    queryFn: ({ signal }) => api.currentGoal(id, signal),
  });
  const tasks = goal.data?.tasks ?? [];
  const done = tasks.filter((t) => t.status === 2).length;
  return (
    <div className="flow">
      <h3>Текущая цель</h3>
      {goal.isPending ? (
        <LoadingState />
      ) : goal.isError ? (
        <Problem error={goal.error} retry={() => void goal.refetch()} />
      ) : goal.data ? (
        <>
          <strong>{goal.data.title}</strong>
          {goal.data.status === 3 && <p>На проверке</p>}
          <progress
            aria-label={goal.data.title}
            value={done}
            max={tasks.length || 1}
          />
          <p>
            {done} из {tasks.length} задач выполнено
          </p>
        </>
      ) : (
        <>
          <strong>Пока нет целей</strong>
          <p>Цели появятся после согласования с наставником</p>
        </>
      )}
    </div>
  );
}
function PairCard({
  pair,
  mentor,
  profile,
}: {
  pair: Pair;
  mentor: boolean;
  profile: boolean;
}) {
  const { profile: form, nextSession: next, id } = pair;
  const name = partnerName(pair, mentor);
  const suffix = '?id=' + id;
  const active = pair.status === 0;
  const time = (s: string) =>
    new Date(s).toLocaleTimeString('ru', {
      hour: '2-digit',
      minute: '2-digit',
    });
  return (
    <article id={'pair-' + id} className="card partner">
      <div className="flow">
        <div className="profile-heading">
          <Avatar name={name} />
          <div>
            <h2>{name}</h2>
            <p>{subtitle(pair)}</p>
          </div>
          <div className={active ? 'active-badge' : 'pill'}>
            {['Активно', 'Завершено', 'Прекращено'][pair.status]}
          </div>
        </div>
        <div className="actions">
          {form?.skills?.map((s) => (
            <span className="pill" key={s.name}>
              {s.name}
            </span>
          ))}
        </div>
        {profile && form && (
          <>
            <h3>Формат и длительность</h3>
            <p>
              {mentorFormat(form)} · {mentorDuration(form)} ·{' '}
              {form.hoursNumberWeek} ч в неделю
            </p>
            <h3>Доступное время</h3>
            <p>{mentorSlots(form).join(' · ') || 'Не указано'}</p>
          </>
        )}
      </div>
      {active ? (
        <CurrentGoal id={id} />
      ) : (
        <div className="flow">
          <h3>Наставничество завершено</h3>
        </div>
      )}
      <div className="flow partner__session">
        <h3>Ближайшая сессия</h3>
        {next && active ? (
          <p>
            {new Date(next.startsAt).toLocaleDateString('ru', {
              day: 'numeric',
              month: 'long',
            })}{' '}
            · {time(next.startsAt)}–{time(next.endsAt)} ·{' '}
            {Intl.DateTimeFormat().resolvedOptions().timeZone}
          </p>
        ) : (
          <p>Пока не запланирована</p>
        )}
        <Link
          to={
            next && active
              ? '/calendar?month=' +
                new Date(next.startsAt).getFullYear() +
                '-' +
                String(new Date(next.startsAt).getMonth() + 1).padStart(2, '0')
              : '/calendar'
          }
        >
          Календарь
        </Link>
      </div>
      <div className="flow">
        <Link className="button button--primary" to={'/chat' + suffix}>
          Написать
        </Link>
        {active && (
          <Link className="button button--secondary" to={'/goals?pair=' + id}>
            Цели и прогресс
          </Link>
        )}
        {mentor && !profile && <Link to={'/student' + suffix}>Профиль</Link>}
        {active && (
          <Link to={'/finish' + suffix}>Завершить наставничество</Link>
        )}
      </div>
    </article>
  );
}
export function Participants({ page, role }: { page: string; role: number }) {
  const [params] = useSearchParams();
  const profile = page === 'student',
    mentor = role === 1;
  const list = usePairs(!profile),
    single = usePair(params.get('id') ?? '', profile);
  const query = profile ? single : list;
  const items = profile
    ? single.data
      ? [single.data]
      : []
    : (list.data ?? []);
  const title = mentor ? 'Мои подопечные' : 'Мои наставники';
  const href = mentor ? '/requests' : '/search';
  return (
    <section className="flow">
      <h1>{profile ? 'Профиль подопечного' : title}</h1>
      {profile ? (
        <Link to="/partners">‹ К моим подопечным</Link>
      ) : (
        <>
          <p>
            Ваши действующие {mentor ? 'подопечные' : 'наставники'}, учебные
            цели и ближайшие встречи.
          </p>
          <div className="spread">
            <h2>
              Действующие {mentor ? 'подопечные' : 'наставники'} ·{' '}
              {list.isSuccess ? items.length : '—'}
            </h2>
            {(items.length > 0 || list.isError) && (
              <Link className="button button--primary" to={href}>
                {mentor ? 'Заявки' : 'Подобрать наставника'}
              </Link>
            )}
          </div>
        </>
      )}
      <div className={profile ? 'flow' : 'pair-grid'}>
        {query.isPending ? (
          <LoadingState />
        ) : query.isError ? (
          <Problem error={query.error} retry={() => void query.refetch()} />
        ) : !items.length ? (
          <article className="card empty-panel">
            <strong>0</strong>
            <h2>{mentor ? 'Пока нет подопечных' : 'Пока нет наставников'}</h2>
            <p>
              После утверждения заявки куратором здесь появится активная пара.
            </p>
            <Link className="button button--primary" to={href}>
              {mentor ? 'К заявкам' : 'Подобрать наставника'}
            </Link>
          </article>
        ) : (
          items.map((p) => (
            <PairCard pair={p} key={p.id} mentor={mentor} profile={profile} />
          ))
        )}
      </div>
      {!profile && list.isSuccess && items.length > 0 && (
        <aside className="tip">
          <h3>Как продолжить работу</h3>
          <p>
            Откройте чат, чтобы обсудить вопросы с участником, или перейдите к
            целям, чтобы проверить прогресс.
          </p>
        </aside>
      )}
    </section>
  );
}
