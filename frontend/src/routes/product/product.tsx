import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { useSession } from '@/entities/session';
import { MentorApplications } from '@/features/applications';
import { Button } from '@/shared/ui';
import { Library, Recovery } from './library';
import { Participants } from './participants';
import { Chat } from './chat';
import { PairForm } from './pair-form';
import { tickets } from './fixtures';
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
            <label className="field">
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
  if (page === 'chat') return <Chat key={data.id} />;
  if (page === 'review' || page === 'finish')
    return (
      <PairForm
        key={page + params.toString() + data.id}
        review={page === 'review'}
      />
    );
  if (['partners', 'student'].includes(page))
    return <Participants page={page} role={role} key={params.toString()} />;
  return <ParticipantForm key={params.toString()} page={page} role={role} />;
}
