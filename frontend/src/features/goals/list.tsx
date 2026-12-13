import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/entities/session';
import type { Goal } from '@/shared/api';
import { Button, Dialog, Input, LoadingState, Select } from '@/shared/ui';
import { message, useGoalAction, usePartners } from './model';
import { GoalForm } from './editor';

function GoalCard({
  goal,
  mentor,
  page,
}: {
  goal: Goal;
  mentor: boolean;
  page: number;
}) {
  const {
    service: { api },
  } = useSession();
  const action = useGoalAction();
  const [remove, setRemove] = useState<{ label: string; task?: string }>();
  const [task, setTask] = useState('');
  const closed = goal.status === 1 || goal.status === 2;
  const address =
    '/goal?id=' + goal.id + '&pair=' + goal.pairId + '&page=' + page;
  return (
    <article className="card preview-stack goal-card">
      <header className="spread">
        <h2>{goal.title}</h2>
        <span className="tag">
          {['В работе', 'Завершена', 'Отменена', 'На проверке'][goal.status]}
        </span>
      </header>
      <strong>{goal.skillName}</strong>
      {goal.description && <p>{goal.description}</p>}
      {goal.reviewComment && (
        <p className="tip">Комментарий наставника · {goal.reviewComment}</p>
      )}
      <h3>Задачи</h3>
      <ul className="task-list">
        {goal.tasks.map((t) => (
          <li key={t.id}>
            <label>
              <input
                type="checkbox"
                checked={t.status === 2}
                disabled={mentor || closed || action.isPending}
                onChange={(e) => {
                  const checked = e.target.checked;
                  action.mutate(() => api.completeTask(goal.id, t.id, checked));
                }}
              />{' '}
              {t.name}
            </label>
            {t.status === 2 && (
              <span className="task-list__done">Выполнено</span>
            )}
            {mentor && !closed && goal.tasks.length > 1 && (
              <Button
                variant="secondary"
                disabled={action.isPending}
                aria-label={'Удалить задачу ' + t.name}
                onClick={() => setRemove({ label: t.name, task: t.id })}
              >
                Удалить
              </Button>
            )}
          </li>
        ))}
      </ul>
      {mentor && !closed && (
        <fieldset disabled={action.isPending} className="preview-stack">
          {goal.tasks.length < 100 && (
            <form
              className="actions"
              onSubmit={(e) => {
                e.preventDefault();
                if (task.trim())
                  action.mutate(() => api.addTask(goal.id, task.trim()), {
                    onSuccess: () => setTask(''),
                  });
              }}
            >
              <Input
                label="Новая задача"
                required
                maxLength={255}
                value={task}
                onChange={(e) => setTask(e.target.value)}
              />
              <Button type="submit" disabled={!task.trim()}>
                Добавить задачу
              </Button>
            </form>
          )}
          <div className="actions">
            {goal.status === 0 ? (
              <Link className="button button--primary" to={address}>
                Редактировать
              </Link>
            ) : (
              <>
                <Button
                  onClick={() => action.mutate(() => api.confirmGoal(goal.id))}
                >
                  Подтвердить выполнение
                </Button>
                <Link
                  className="button button--secondary"
                  to={address + '&action=return'}
                >
                  Вернуть на доработку
                </Link>
              </>
            )}
            <Button
              variant="secondary"
              onClick={() => setRemove({ label: goal.title })}
            >
              Удалить цель
            </Button>
          </div>
        </fieldset>
      )}
      {remove && (
        <Dialog
          title={remove.task ? 'Удалить задачу?' : 'Удалить цель?'}
          onClose={() => setRemove(undefined)}
        >
          <p>{remove.label}</p>
          <div className="actions">
            <Button variant="secondary" onClick={() => setRemove(undefined)}>
              Отмена
            </Button>
            <Button
              disabled={action.isPending}
              onClick={() => {
                const id = remove.task;
                action.mutate(() =>
                  id ? api.removeTask(goal.id, id) : api.cancelGoal(goal.id),
                );
                setRemove(undefined);
              }}
            >
              Удалить
            </Button>
          </div>
        </Dialog>
      )}
      {action.isError && <p role="alert">{message(action.error)}</p>}
    </article>
  );
}

function PairGoals({ pairId, mentor }: { pairId: string; mentor: boolean }) {
  const {
    data,
    service: { api },
  } = useSession();
  const [params, setParams] = useSearchParams();
  const raw = Number(params.get('page'));
  const page =
    Number.isSafeInteger(raw) && raw > 0 && raw <= 214748364 ? raw : 1;
  const key = ['learning', data?.id, pairId];
  const goals = useQuery({
    queryKey: [...key, 'list', page],
    queryFn: ({ signal }) => api.goals(pairId, page, signal),
    retry: false,
    refetchOnWindowFocus: 'always',
    refetchOnMount: 'always',
  });
  const progress = useQuery({
    queryKey: [...key, 'progress'],
    queryFn: ({ signal }) => api.progress(pairId, signal),
    retry: false,
    refetchOnWindowFocus: 'always',
    refetchOnMount: 'always',
  });
  const move = (n: number) => setParams({ pair: pairId, page: String(n) });
  if (goals.isPending) return <LoadingState />;
  if (goals.isError)
    return (
      <div role="alert">
        {message(goals.error)}{' '}
        <Button onClick={() => void goals.refetch()}>Повторить</Button>
      </div>
    );
  return (
    <div className="two-columns">
      <section className="preview-stack">
        {mentor && <GoalForm pairId={pairId} onSaved={() => move(1)} />}
        {!goals.data.items.length && (
          <div className="card">
            <h2>Пока нет целей</h2>
            <p>
              {mentor
                ? 'Добавьте первую цель для подопечного.'
                : 'Здесь появятся цели, созданные вашим наставником.'}
            </p>
          </div>
        )}
        {goals.data.items.map((g) => (
          <GoalCard key={g.id} goal={g} mentor={mentor} page={page} />
        ))}
        {(page > 1 || goals.data.totalPages > 1) && (
          <div className="actions">
            <Button
              disabled={page <= 1}
              onClick={() =>
                move(Math.min(page - 1, goals.data.totalPages || 1))
              }
            >
              Назад
            </Button>
            <span>Страница {page}</span>
            <Button
              disabled={page >= goals.data.totalPages}
              onClick={() => move(page + 1)}
            >
              Далее
            </Button>
          </div>
        )}
      </section>
      <aside className="preview-stack">
        <article className="card">
          <h2>Прогресс по навыкам</h2>
          {progress.isPending ? (
            <LoadingState />
          ) : progress.isError ? (
            <div role="alert">
              {message(progress.error)}{' '}
              <Button onClick={() => void progress.refetch()}>Повторить</Button>
            </div>
          ) : progress.data.length ? (
            progress.data.map((p) => (
              <div key={p.skillId} className="progress">
                <div className="row">
                  <strong>{p.skillName}</strong>
                  <span>{p.percentage}%</span>
                </div>
                <progress
                  aria-label={p.skillName}
                  value={p.percentage}
                  max={100}
                />
                <p>
                  {p.completedTasks} из {p.totalTasks} задач выполнено
                </p>
              </div>
            ))
          ) : (
            <p>Пока нет данных о прогрессе.</p>
          )}
        </article>
        <article className="card">
          <h2>Проверка цели</h2>
          <p>
            Когда все задачи выполнены, цель переходит на проверку. Наставник
            может подтвердить выполнение или вернуть задачи с комментарием.
          </p>
        </article>
      </aside>
    </div>
  );
}
export function Goals() {
  const { data } = useSession();
  const partners = usePartners();
  const [params, setParams] = useSearchParams();
  if (!data) return <Navigate to="/login" replace />;
  if (data.role > 1) return <h1>Доступ запрещён</h1>;
  const mentor = data.role === 1;
  const pairId = params.has('pair')
    ? partners.data?.find((p) => p.pairId === params.get('pair'))?.pairId
    : partners.data?.[0]?.pairId;
  return (
    <>
      <h1>Цели и прогресс</h1>
      <p className="muted">
        {mentor
          ? 'Создавайте цели для подопечных и отслеживайте развитие их навыков'
          : 'Выполняйте задачи и развивайте навыки вместе с наставником'}
      </p>
      {partners.isPending ? (
        <LoadingState />
      ) : partners.isError ? (
        <div role="alert">
          {message(partners.error)}{' '}
          <Button onClick={() => void partners.refetch()}>Повторить</Button>
        </div>
      ) : !pairId && params.has('pair') ? (
        <Link to="/goals">Пара недоступна. К списку пар</Link>
      ) : !pairId ? (
        <section className="card empty-panel">
          <h2>{mentor ? 'Пока нет подопечных' : 'Пока нет наставников'}</h2>
          <p>Пара появится после одобрения заявки куратором.</p>
        </section>
      ) : (
        <>
          <div className="goals__mentor">
            <Select
              label={mentor ? 'Подопечный' : 'Наставник'}
              value={pairId}
              onChange={(e) => setParams({ pair: e.target.value })}
            >
              {partners.data.map((p, i) => (
                <option key={p.pairId} value={p.pairId}>
                  {[p.firstName, p.lastName].filter(Boolean).join(' ') ||
                    'Пара ' + (i + 1)}
                </option>
              ))}
            </Select>
          </div>
          <PairGoals key={pairId} pairId={pairId} mentor={mentor} />
        </>
      )}
    </>
  );
}
