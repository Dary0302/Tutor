import { Link, Navigate, useSearchParams } from 'react-router';
import type { ReactNode } from 'react';
import { useSession } from '@/entities/session';
import { Button, Input } from '@/shared/ui';
import {
  MentorApplications,
  MentorApplicationCount,
} from '@/features/applications';

function Preview({ children }: { children: ReactNode }) {
  const session = useSession();
  if (!session.data) return <Navigate to="/login" replace />;
  if (session.data.role > 1)
    return (
      <section>
        <h1>Доступ запрещён</h1>
      </section>
    );
  return <>{children}</>;
}
export function MentorHomeRoute() {
  const { data } = useSession();
  const [params] = useSearchParams();
  const upcoming = params.get('session') !== 'none';
  if (!data) return <Navigate to="/login" replace />;
  if (data.role !== 1) return <h1>Доступ запрещён</h1>;
  return (
    <Preview>
      <h1>Главная наставника</h1>
      <p className="muted">
        Здравствуйте! Вот что происходит с вашим наставничеством.
      </p>
      <div className="stats">
        {[
          ['Проведено сессий', '32', 'За всё время'],
          ['Подопечных', '3', 'Сейчас занимаются с вами'],
          [
            'Новых заявок',
            <MentorApplicationCount key="count" />,
            'Ожидают вашего решения',
          ],
        ].map(([label, value, caption]) => (
          <article className="stats__card" key={String(label)}>
            <h2>{label}</h2>
            <strong>{value}</strong>
            <span>{caption}</span>
          </article>
        ))}
      </div>
      <div className={upcoming ? 'two-columns' : 'preview-stack'}>
        <MentorApplications />
        {upcoming && (
          <aside className="preview-stack">
            <h2>Предстоящая сессия</h2>
            <article className="card preview-stack">
              <p>3 ноября · вторник</p>
              <h3>18:00–19:00</h3>
              <h3>Екатерина Смирнова</h3>
              <p>Разбор ML-проекта</p>
              <p>Онлайн · 60 мин</p>
              <Link className="button button--primary" to="/calendar">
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
    </Preview>
  );
}
export function CalendarRoute() {
  const { data } = useSession();
  const mentor = data?.role === 1;
  const names = mentor
    ? ['Екатерина Смирнова', 'Павел Андреев']
    : ['Александр Иванов', 'Мария Петрова'];
  const cells = Array.from({ length: 42 }, (_, index) => ({
    day: index < 6 ? 26 + index : index > 35 ? index - 35 : index - 5,
    outside: index < 6 || index > 35,
  }));
  const events = [3, 4, 10, 17];
  const calendar = (
    <section className="card calendar" aria-label="Ноябрь 2026">
      <div className="row">
        <Button disabled aria-label="Предыдущий месяц">
          ‹
        </Button>
        <h2>Ноябрь 2026</h2>
        <Button disabled aria-label="Следующий месяц">
          ›
        </Button>
      </div>
      <div className="calendar__grid">
        {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((day) => (
          <strong key={day}>{day}</strong>
        ))}
        {cells.map(({ day, outside }, index) => (
          <div
            className={`calendar__day${outside ? ' calendar__day--outside' : ''}${day === 3 && !outside ? ' calendar__day--selected' : ''}`}
            key={index}
          >
            <strong>{day}</strong>
            {!outside && events.includes(day) && (
              <div className="calendar__event">
                <strong>{day === 4 ? '19:00–20:00' : '18:00–19:00'}</strong>
                <span>{names[day === 4 ? 1 : 0]}</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
  return (
    <Preview>
      <h1>Календарь сессий</h1>
      <p className="muted">
        {mentor
          ? 'Планируйте встречи с подопечными и управляйте расписанием'
          : 'Ваши встречи с наставниками · время указано по Москве, UTC+3'}
      </p>
      <div className={mentor ? 'two-columns' : 'preview-stack'}>
        {calendar}
        {mentor && (
          <aside className="card preview-stack">
            <h2>Новая сессия</h2>
            <Input label="Подопечный" value={names[0]} disabled />
            <Input label="Дата" value="03.11.2026" disabled />
            <p>
              Дата подставлена из выбранного дня.
              <br />
              Можно выбрать другую в поле даты.
            </p>
            <div className="form-grid">
              <Input label="Время начала" value="18:00" disabled />
              <Input label="Время конца" value="19:00" disabled />
            </div>
            <Input label="Тема сессии" value="Разбор ML-проекта" disabled />
            <Button disabled>Запланировать</Button>
          </aside>
        )}
      </div>
      <h2>Сессии месяца</h2>
      <div className="card">
        <table className="sessions">
          <tbody>
            {events.slice(0, mentor ? 2 : 4).map((day, i) => (
              <tr key={day}>
                <td>{String(day).padStart(2, '0')}.11.2026</td>
                <td>{day === 4 ? '19:00–20:00' : '18:00–19:00'}</td>
                <td>{names[day === 4 ? 1 : 0]}</td>
                <td>
                  {
                    (mentor
                      ? ['Разбор ML-проекта', 'Архитектура сервиса']
                      : [
                          'Разбор HTML-дашборда',
                          'Адаптивная вёрстка',
                          'Разбор задач',
                          'Проверка прогресса',
                        ])[i]
                  }
                </td>
                {mentor && (
                  <td>
                    <Button variant="secondary" disabled>
                      Отменить
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Preview>
  );
}
