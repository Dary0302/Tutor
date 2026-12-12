import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { useSession } from '@/entities/session';
import { MentorApplications } from '@/features/applications';
import { Button, Input } from '@/shared/ui';
import { Library, Recovery } from './library';
import { partners, tickets, conversation } from './fixtures';
import { ParticipantForm } from './participant-form';

function Tickets() {
  const [params] = useSearchParams();
  const filter = params.get('status');
  const ticket = tickets[Number(params.get('id') ?? -1)];
  const [answered, setAnswered] = useState(false);
  if (ticket)
    return (
      <section className="flow">
        <h1>Обращение {ticket[0]?.split(' · ')[0]}</h1>
        <Link to="/tickets">‹ К обращениям</Link>
        <div className="two-columns">
          <article className="card flow">
            <strong className="pill">{ticket[1]}</strong>
            <h2>{ticket[0]}</h2>
            <p>{ticket[3]}</p>
            <label>
              Ответ участнику
              <textarea rows={6} className="field__control" />
            </label>
            <Button onClick={() => setAnswered(true)}>Отправить ответ</Button>
            {answered && <p role="status">Демонстрация. Ответ не отправлен.</p>}
          </article>
          <aside className="card flow">
            <h2>Автор обращения</h2>
            <p>{ticket[2]}</p>
          </aside>
        </div>
      </section>
    );
  const list = params.has('empty')
    ? []
    : tickets.filter((t) => !filter || filter === t[1]);
  return (
    <section className="flow">
      <h1>Обращения</h1>
      <p>
        Рассматривайте вопросы участников и помогайте решать проблемы
        наставничества.
      </p>
      <div className="stats">
        {['Новые', 'В работе', 'Решённые'].map((title, i) => (
          <Link
            className="card flow"
            key={title}
            to={'?status=' + tickets[i]?.[1]}
          >
            {title}
            <strong>{params.has('empty') ? 0 : 1}</strong>
            <p>
              {['Ожидают ответа', 'На рассмотрении', 'Обращения закрыты'][i]}
            </p>
          </Link>
        ))}
      </div>
      <div className="actions">
        <Link
          className="pill"
          aria-current={!params.has('status') ? 'true' : undefined}
          to="/tickets"
        >
          Все обращения
        </Link>
        {tickets.map((t) => (
          <Link
            className="pill"
            data-status={t[1]}
            aria-current={params.get('status') === t[1] ? 'true' : undefined}
            key={t[0]}
            to={'?status=' + t[1]}
          >
            {t[1]}
          </Link>
        ))}
      </div>
      {list.length === 0 && (
        <section className="card empty-panel">
          <h2>Нет обращений</h2>
          <p>Когда участники напишут куратору, их обращения появятся здесь.</p>
          <Link className="button button--primary" to="/approval-queue">
            К очереди на утверждение
          </Link>
        </section>
      )}
      {list.map((t) => (
        <article className="card flow" key={t[0]}>
          <div className="spread">
            <h2>{t[0]}</h2>
            <span className="pill" data-status={t[1]}>
              {t[1]}
            </span>
          </div>
          <p>{t[2]}</p>
          <p>{t[3]}</p>
          <Link to={'?id=' + tickets.indexOf(t)}>Подробнее</Link>
        </article>
      ))}
    </section>
  );
}
function Participants({ page, role }: { page: string; role: number }) {
  const [params] = useSearchParams();
  const people = partners[role] ?? [];
  const id = Number(params.get('id') ?? 0);
  const person = people[id] ?? people[0];
  const [search, setSearch] = useState('');
  const [messages, setMessages] = useState<string[]>([]);
  if (!person) return null;
  const title = role ? 'Мои подопечные' : 'Мои наставники';
  if (page === 'chat')
    return (
      <section className="flow">
        <h1>{role ? 'Чат с подопечными' : 'Чат с наставниками'}</h1>
        <p>Общайтесь по учебным вопросам и обсуждайте ближайшие встречи.</p>
        <Link to="/partners">
          ‹ {role ? 'К моим подопечным' : 'К моим наставникам'}
        </Link>
        <div className="chat">
          <aside className="card flow">
            <h2>Диалоги</h2>
            <input
              className="field__control"
              aria-label="Поиск по имени"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по имени"
            />
            {people.map(
              (p, i) =>
                p.name.toLowerCase().includes(search.trim().toLowerCase()) && (
                  <Link
                    key={p.name}
                    className={p === person ? 'contact selected' : 'contact'}
                    to={'?id=' + i}
                  >
                    <span className="avatar">
                      {p.name.split(' ').map((w) => w[0])}
                    </span>
                    <span>
                      {p.name}
                      <small>
                        {i ? 'Нет сообщений' : conversation.at(-1)?.body}
                      </small>
                    </span>
                  </Link>
                ),
            )}
          </aside>
          <article className="card flow">
            <header className="profile-heading">
              <span className="avatar">
                {person.name.split(' ').map((w) => w[0])}
              </span>
              <div>
                <h2>{person.name}</h2>
                <p>{role ? 'Ваш подопечный' : 'Ваш наставник'}</p>
              </div>
              <Link to={role ? '/student?id=' + id : '/partners'}>Профиль</Link>
            </header>
            {person === people[0] ? (
              <>
                <small className="chat-date">30 ноября</small>
                {conversation.map(({ body, time }, i) => (
                  <p
                    key={time}
                    className={i % 2 === role ? 'bubble outgoing' : 'bubble'}
                  >
                    {body}
                    <small>{time}</small>
                  </p>
                ))}
              </>
            ) : (
              !messages.length && <p>Нет сообщений</p>
            )}
            {messages.map((m, i) => (
              <p key={i} className="bubble outgoing">
                {m}
              </p>
            ))}
            <form
              className="spread"
              onSubmit={(e) => {
                e.preventDefault();
                const m = String(
                  new FormData(e.currentTarget).get('message'),
                ).trim();
                if (m) setMessages([...messages, m]);
                e.currentTarget.reset();
              }}
            >
              <Input
                required
                label="Сообщение"
                placeholder="Напишите сообщение…"
                name="message"
              />
              <Button type="submit">Отправить</Button>
            </form>
            <small>Сообщения видны только в этом примере.</small>
          </article>
        </div>
      </section>
    );
  const profile = page === 'student';
  return (
    <section className="flow">
      <h1>{profile ? 'Профиль подопечного' : title}</h1>
      {profile ? (
        <Link to="/partners">‹ К моим подопечным</Link>
      ) : (
        <>
          <p>
            Ваши действующие {role ? 'подопечные' : 'наставники'}, учебные цели
            и ближайшие встречи.
          </p>
          <div className="spread">
            <h2>
              Действующие {role ? 'подопечные' : 'наставники'} ·{' '}
              {params.has('empty') ? 0 : people.length}
            </h2>
            <Link
              className="button button--primary"
              to={role ? '/requests' : '/search'}
            >
              {role ? 'Заявки' : 'Подобрать наставника'}
            </Link>
          </div>
        </>
      )}
      <div className={profile ? 'flow' : 'pair-grid'}>
        {!profile && params.has('empty') ? (
          <article className="card empty-panel">
            <strong>0</strong>
            <h2>{role ? 'Пока нет подопечных' : 'Пока нет наставников'}</h2>
            <p>
              После утверждения заявки куратором здесь появится активная пара.
            </p>
            <Link
              className="button button--primary"
              to={role ? '/requests' : '/search'}
            >
              {role ? 'К заявкам' : 'Подобрать наставника'}
            </Link>
          </article>
        ) : (
          (profile ? [person] : people).map((p) => {
            const suffix = '?id=' + people.indexOf(p);
            return (
              <article key={p.name} className="card partner">
                <div className="flow">
                  <div className="profile-heading">
                    <span className="avatar">
                      {p.name.split(' ').map((w) => w[0])}
                    </span>
                    <div>
                      <h2>{p.name}</h2>
                      <p>{p.job}</p>
                    </div>
                    <div className="active-badge">Активно</div>
                  </div>
                  <div className="actions">
                    {p.skills.map((s) => (
                      <span className="pill" key={s}>
                        {s}
                      </span>
                    ))}
                  </div>
                  {profile && (
                    <>
                      <h3>Формат и длительность</h3>
                      <p>Онлайн · 3–6 месяцев · 4 ч в неделю</p>
                      <h3>Доступное время</h3>
                      <p>Пн, 18:00–19:00 · Ср, 19:00–20:00</p>
                    </>
                  )}
                </div>
                <div className="flow">
                  <h3>Текущая цель</h3>
                  {!role && p === people[1] ? (
                    <>
                      <strong>Пока нет целей</strong>
                      <p>Цели появятся после согласования с наставником</p>
                    </>
                  ) : (
                    <>
                      <strong>{p.goal}</strong>
                      <progress value={5} max={10} />
                      <p>5 из 10 задач выполнено</p>
                    </>
                  )}
                </div>
                <div className="flow partner__session">
                  <h3>Ближайшая сессия</h3>
                  <p>
                    {p === people[1]
                      ? 'Пока не запланирована'
                      : '2 декабря · 18:00–19:00'}
                  </p>
                  <Link to="/calendar">Календарь</Link>
                </div>
                <div className="flow">
                  <Link
                    className="button button--primary"
                    to={'/chat' + suffix}
                  >
                    Написать
                  </Link>
                  <Link
                    className="button button--secondary"
                    to={
                      !role && p === people[1]
                        ? '/goals?mentor=maria'
                        : '/goals'
                    }
                  >
                    Цели и прогресс
                  </Link>
                  {!!role && !profile && (
                    <Link to={'/student' + suffix}>Профиль</Link>
                  )}
                  {!role && <Link to={'/review' + suffix}>Оставить отзыв</Link>}
                  <Link to={'/finish' + suffix}>Завершить наставничество</Link>
                </div>
              </article>
            );
          })
        )}
      </div>
      {!profile && !params.has('empty') && (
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
export function ProductRoute({ page }: { page: string }) {
  const { data } = useSession();
  const [params] = useSearchParams();
  if (page === 'recovery' || page === 'reset')
    return <Recovery reset={page === 'reset'} />;
  if (page === 'faq' || page === 'agreement') return <Library page={page} />;
  if (!data) return <Navigate to="/login" replace />;
  const role = data.role;
  const admin = page === 'tickets' || page === 'content';
  if (
    admin !== (role === 2) ||
    (['goal', 'student', 'requests'].includes(page) && role !== 1) ||
    (page === 'review' && role !== 0)
  )
    return <h1>Доступ запрещён</h1>;
  if (page === 'content') return <Library page={page} />;
  if (page === 'tickets') return <Tickets />;
  if (page === 'requests')
    return (
      <section className="mentor-requests">
        <header>
          <h1>Заявки</h1>
          <p>Рассматривайте входящие заявки на наставничество.</p>
        </header>
        <MentorApplications standalone />
      </section>
    );
  if (['partners', 'chat', 'student'].includes(page))
    return <Participants page={page} role={role} key={params.toString()} />;
  return <ParticipantForm key={params.toString()} page={page} role={role} />;
}
