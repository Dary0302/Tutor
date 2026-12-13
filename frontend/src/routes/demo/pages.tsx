import { useEffect } from 'react';
import { Link, Navigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { MentorApplications } from '@/features/applications';
import { LoadingState } from '@/shared/ui';
import {
  displayDate,
  monthKey,
  duration,
  Failure,
  interval,
  linkTo,
  useDeadline,
  useSchedule,
  zone,
} from './schedule';

export function MentorHomeRoute() {
  const { data, api, mentor, name } = useSchedule(true);
  const stats = useQuery({
    queryKey: ['schedule', 'stats', data?.id],
    enabled: mentor,
    queryFn: ({ signal }) => api.mentorStats(signal),
    retry: false,
    refetchOnWindowFocus: 'always',
    refetchOnMount: 'always',
  });
  const next = stats.data?.nextSession;
  useDeadline(next?.startsAt);
  const expired = !!next && Date.parse(next.startsAt) <= Date.now();
  const { refetch } = stats;
  useEffect(() => {
    if (expired) void refetch();
  }, [expired, refetch]);
  if (!data) return <Navigate to="/login" replace />;
  if (!mentor) return <h1>Доступ запрещён</h1>;
  const upcoming =
    !stats.isError && !expired && next?.status === 0 ? next : null;
  return (
    <>
      <h1>Главная наставника</h1>
      <p className="muted">
        Здравствуйте! Вот что происходит с вашим наставничеством.
      </p>
      {stats.isPending ? (
        <LoadingState />
      ) : stats.isError ? (
        <Failure error={stats.error} retry={() => void refetch()} />
      ) : (
        <div className="stats">
          {[
            ['Проведено сессий', stats.data.completedSessions, 'За всё время'],
            [
              'Подопечных',
              stats.data.activeStudents,
              'Сейчас занимаются с вами',
            ],
            [
              'Новых заявок',
              stats.data.newApplications,
              'Ожидают вашего решения',
            ],
          ].map(([label, value, caption]) => (
            <article className="stats__card" key={label}>
              <h2>{label}</h2>
              <strong>{value}</strong>
              <span>{caption}</span>
            </article>
          ))}
        </div>
      )}
      <div
        className={upcoming ? 'two-columns mentor-dashboard' : 'preview-stack'}
      >
        <MentorApplications />
        {upcoming && (
          <aside className="preview-stack">
            <h2>Предстоящая сессия</h2>
            <article className="card preview-stack">
              <p>
                {displayDate(upcoming.startsAt)} · {zone}
              </p>
              <h3>{interval(upcoming)}</h3>
              <h3>{name(upcoming.pairId)}</h3>
              <p>{upcoming.agenda}</p>
              <p className="session-format">{duration(upcoming)} мин</p>
              <Link to={linkTo(upcoming)}>Подробнее</Link>
              <Link
                className="button button--primary"
                to={'/calendar?month=' + monthKey(new Date(upcoming.startsAt))}
              >
                Открыть календарь
              </Link>
            </article>
          </aside>
        )}
      </div>
      <section className="schedule-banner">
        <div>
          <h2>Расписание под рукой</h2>
          <p>
            Нажмите на день в календаре — дата новой сессии заполнится
            автоматически.
          </p>
        </div>
        <Link className="button button--primary" to="/calendar">
          Календарь
        </Link>
      </section>
    </>
  );
}
