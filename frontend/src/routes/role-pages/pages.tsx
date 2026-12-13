import { Navigate } from 'react-router';
import { useSession } from '@/entities/session';
import { rankings, rewards } from './fixtures';

export function RewardsRoute() {
  const { data } = useSession();
  if (!data) return <Navigate to="/login" replace />;
  if (data.role !== 0 && data.role !== 1) return <h1>Доступ запрещён</h1>;
  const reward = rewards[data.role];
  return (
    <section className="role-page">
      <header>
        <h1>Награды</h1>
        <p>Достижения и рейтинг участников «Куратора».</p>
      </header>
      <div className="role-page__columns">
        <section className="card role-page__tile role-page__tile--summary">
          <h2>Заработанные баллы</h2>
          <strong>{reward.points} баллов</strong>
          <p>За активность в программе наставничества</p>
        </section>
        <section className="card role-page__tile role-page__tile--summary">
          <h2>Место в рейтинге</h2>
          <strong>{reward.rank}</strong>
          <p>По баллам участников</p>
        </section>
      </div>
      <section className="role-page__badges">
        <h2>
          Мои достижения · {reward.badges.filter(([earned]) => earned).length}{' '}
          из {reward.badges.length}
        </h2>
        <ul className="role-page__columns role-page__list">
          {reward.badges.map(([earned, title, text]) => (
            <li className="card role-page__badge" key={title}>
              <span className={earned ? 'earned' : ''}>
                {earned ? '✓ Получено' : '○ Не получено'}
              </span>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <div className="role-page__columns">
        {rankings.map(({ title, entries }) => (
          <section className="card role-page__tile" key={title}>
            <h2>{title}</h2>
            <ol className="role-page__ranking">
              {entries.map(([name, score]) => (
                <li key={name}>
                  <div>
                    <span>{name}</span>
                    <strong>{score} баллов</strong>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </section>
  );
}
