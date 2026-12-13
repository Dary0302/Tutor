import { Navigate } from 'react-router';
import { useSession } from '@/entities/session';
import { useRewards } from '@/entities/gamification';
import { Button, LoadingState } from '@/shared/ui';

const plural = new Intl.PluralRules('ru');
function points(n: number) {
  const form = plural.select(n);
  return (
    n + ' ' + (form === 'one' ? 'балл' : form === 'few' ? 'балла' : 'баллов')
  );
}
function Retry({ retry }: { retry: () => void }) {
  return (
    <div role="alert">
      <p>Не удалось загрузить данные.</p>
      <Button onClick={retry}>Повторить</Button>
    </div>
  );
}

export function RewardsRoute() {
  const { data, service } = useSession();
  if (!data) return <Navigate to="/login" replace />;
  if (data.role !== 0 && data.role !== 1) return <h1>Доступ запрещён</h1>;

  return <Rewards api={service.api} role={data.role} userId={data.id} />;
}
function Rewards({
  api,
  role,
  userId,
}: {
  api: Parameters<typeof useRewards>[0];
  role: 0 | 1;
  userId: string;
}) {
  const { profile, mentors, students } = useRewards(api, userId, role);
  const reward = profile.data;
  const rankings = [
    { title: 'Топ наставников', query: mentors },
    { title: 'Топ менти', query: students },
  ];

  return (
    <section className="role-page">
      <header>
        <h1>Награды</h1>
        <p>Достижения и рейтинг участников «Куратора».</p>
      </header>
      {profile.isError ? (
        <Retry retry={() => void profile.refetch()} />
      ) : !reward ? (
        <LoadingState />
      ) : (
        <>
          <div className="role-page__columns">
            <section className="card role-page__tile role-page__tile--summary">
              <h2>Заработанные баллы</h2>
              <strong>{points(reward.points)}</strong>
              <p>За активность в программе наставничества</p>
            </section>
            <section className="card role-page__tile role-page__tile--summary">
              <h2>Место в рейтинге</h2>
              <strong>
                {reward.rank == null
                  ? 'Пока вне рейтинга'
                  : '№ ' +
                    reward.rank +
                    (role === 1 ? ' среди наставников' : ' среди менти')}
              </strong>
              <p>По баллам участников</p>
            </section>
          </div>
          <section className="role-page__badges">
            <h2>
              Мои достижения ·{' '}
              {reward.catalog.filter(({ earned }) => earned).length} из{' '}
              {reward.catalog.length}
            </h2>
            {!reward.catalog.length && <p>Пока нет достижений</p>}
            <ul className="role-page__columns role-page__list">
              {reward.catalog.map(({ code, earned, title, description }) => (
                <li className="card role-page__badge" key={code}>
                  <span className={earned ? 'earned' : ''}>
                    {earned ? '✓ Получено' : '○ Не получено'}
                  </span>
                  <div>
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      <div className="role-page__columns">
        {rankings.map(({ title, query }) => (
          <section className="card role-page__tile" key={title}>
            <h2>{title}</h2>
            {query.isError ? (
              <Retry retry={() => void query.refetch()} />
            ) : query.isPending ? (
              <LoadingState />
            ) : !query.data.length ? (
              <p>Пока нет лидеров</p>
            ) : (
              <ol className="role-page__ranking">
                {query.data.map(
                  ({ userId, firstName, lastName, points: score, rank }) => (
                    <li key={userId} value={rank}>
                      <span className="role-page__rank">{rank}</span>
                      <div>
                        <span>
                          {[firstName, lastName].filter(Boolean).join(' ') ||
                            'Участник'}
                        </span>
                        <strong>{points(score)}</strong>
                      </div>
                    </li>
                  ),
                )}
              </ol>
            )}
          </section>
        ))}
      </div>
    </section>
  );
}
