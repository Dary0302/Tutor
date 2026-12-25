import { useState } from 'react';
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
              <p className="session-format">
                <span>Онлайн</span> · 60 мин
              </p>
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
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState(3);
  const month = new Date(2026, 10 + offset, 1);
  const title =
    month
      .toLocaleDateString('ru', { month: 'long' })
      .replace(/^./, (s) => s.toUpperCase()) +
    ' ' +
    month.getFullYear();
  const cells = Array.from({ length: 42 }, (_, i) => {
    const date = new Date(
      2026,
      10 + offset,
      1 + i - ((month.getDay() + 6) % 7),
    );
    return {
      day: date.getDate(),
      outside: date.getMonth() !== month.getMonth(),
    };
  });
  const events = offset === 0 ? [3, 4, 10, 17].slice(0, mentor ? 2 : 4) : [];
  function changeMonth(step: number) {
    setOffset(offset + step);
    setSelected(1);
  }
  const calendar = (
    <section className="card calendar" aria-label={title}>
      <div className="row">
        <Button onClick={() => changeMonth(-1)} aria-label="Предыдущий месяц">
          ‹
        </Button>
        <h2>{title}</h2>
        <Button onClick={() => changeMonth(1)} aria-label="Следующий месяц">
          ›
        </Button>
      </div>
      <div className="calendar__grid">
        {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((day) => (
          <strong key={day}>{day}</strong>
        ))}
        {cells.map(({ day, outside }, index) => (
          <div
            className={`calendar__day${outside ? ' calendar__day--outside' : ''}${day === selected && !outside ? ' calendar__day--selected' : ''}`}
            key={index}
          >
            {mentor && !outside ? (
              <button
                className="calendar-date"
                aria-pressed={selected === day}
                onClick={() => setSelected(day)}
              >
                {day}
              </button>
            ) : (
              <strong>{day}</strong>
            )}
            {!outside && events.includes(day) && (
              <Link
                className="calendar__event"
                to={'/session?event=' + events.indexOf(day)}
              >
                <strong>{day === 4 ? '19:00–20:00' : '18:00–19:00'}</strong>
                <span>{names[day === 4 ? 1 : 0]}</span>
              </Link>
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
            <Input
              label="Дата"
              type="date"
              value={
                month.getFullYear() +
                '-' +
                String(month.getMonth() + 1).padStart(2, '0') +
                '-' +
                String(selected).padStart(2, '0')
              }
              onChange={(e) => {
                const date = e.target.valueAsDate;
                if (date) {
                  setSelected(date.getUTCDate());
                  setOffset(
                    (date.getUTCFullYear() - 2026) * 12 +
                      date.getUTCMonth() -
                      10,
                  );
                }
              }}
            />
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
            {!events.length && (
              <tr>
                <td>На этот месяц сессий нет.</td>
              </tr>
            )}
            {events.map((day, i) => (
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
                <td>
                  <Link to={'/session?event=' + i}>Подробнее</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Preview>
  );
}
