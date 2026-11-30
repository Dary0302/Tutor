import { useId, useState } from 'react';
import { goalStatusLabel } from '@/entities/goals';
import type { Goal, GoalAction } from '@/entities/goals';
import { Button, Dialog, Input } from '@/shared/ui';
import { DeleteIcon } from './form';

export function GoalCard({
  goal,
  mentor,
  busy,
  run,
  failure,
}: {
  goal: Goal;
  mentor: boolean;
  busy: boolean;
  run: (action: GoalAction) => Promise<unknown>;
  failure?: string | undefined;
}) {
  const id = useId();
  const [adding, setAdding] = useState(false),
    [name, setName] = useState(''),
    [error, setError] = useState(''),
    [cancel, setCancel] = useState(false);
  const closed = goal.status === 'Completed' || goal.status === 'Cancelled';
  const perform = (action: GoalAction) => {
    void run(action).catch(() => undefined);
  };
  return (
    <article className="goals-card goal-card" aria-labelledby={`${id}-title`}>
      <header className="goal-card__header">
        <h2 id={`${id}-title`}>{goal.title}</h2>
        {mentor && !closed ? (
          <Button
            variant="secondary"
            className="goals-icon"
            disabled={busy}
            aria-label={`Удалить цель: ${goal.title}`}
            onClick={() => setCancel(true)}
          >
            <DeleteIcon />
          </Button>
        ) : (
          <span className="tag">{goalStatusLabel[goal.status]}</span>
        )}
      </header>
      <div className="goal-card__summary">
        <span className="tag">{goal.skillName}</span>
        <p className="muted">
          {goal.completedTasks} из {goal.totalTasks} задач выполнено
        </p>
      </div>
      {goal.description && <p>{goal.description}</p>}
      {goal.status === 'PendingReview' && (
        <p className="goal-card__review">
          Все задачи выполнены · цель отправлена на проверку наставнику
        </p>
      )}
      <h3>Задачи</h3>
      <ul className={`goal-tasks${mentor ? ' goal-tasks--mentor' : ''}`}>
        {goal.tasks.map((task) => (
          <li className="goal-tasks__row" key={task.id}>
            <input
              className="goal-tasks__check"
              id={`${id}-${task.id}`}
              type="checkbox"
              checked={task.status === 'Completed'}
              disabled={mentor || busy || closed}
              onChange={(event) =>
                perform({
                  type: 'complete',
                  goalId: goal.id,
                  taskId: task.id,
                  completed: event.target.checked,
                })
              }
            />
            <label className="goal-tasks__name" htmlFor={`${id}-${task.id}`}>
              {task.name}
            </label>
            {task.status === 'Completed' ? (
              <span className="goal-tasks__done">✓ Выполнено</span>
            ) : mentor || closed ? (
              <span className="muted">В работе</span>
            ) : (
              <Button
                variant="secondary"
                disabled={busy}
                aria-label={`Выполнено: ${task.name}`}
                onClick={() =>
                  perform({
                    type: 'complete',
                    goalId: goal.id,
                    taskId: task.id,
                    completed: true,
                  })
                }
              >
                Выполнено
              </Button>
            )}
            {mentor && !closed && (
              <Button
                variant="secondary"
                className="goals-icon"
                aria-label={`Удалить задачу: ${task.name}`}
                disabled={busy || goal.tasks.length <= 1}
                onClick={() =>
                  perform({ type: 'remove', goalId: goal.id, taskId: task.id })
                }
              >
                <DeleteIcon />
              </Button>
            )}
          </li>
        ))}
      </ul>
      {mentor && !closed && (
        <>
          {adding && (
            <form
              className="goal-card__add"
              noValidate
              onSubmit={async (event) => {
                event.preventDefault();
                if (!name.trim() || name.trim().length > 255) {
                  setError('Введите название задачи от 1 до 255 символов.');
                  return;
                }
                try {
                  await run({
                    type: 'add',
                    goalId: goal.id,
                    name: name.trim(),
                  });
                  setName('');
                  setError('');
                  setAdding(false);
                } catch {
                  /* The page displays the mutation error and preserves this input. */
                }
              }}
            >
              <Input
                label={`Новая задача для цели «${goal.title}»`}
                value={name}
                onChange={(event) => setName(event.target.value)}
                error={error || undefined}
                disabled={busy}
                autoFocus
              />
              <div className="goals-actions">
                <Button type="submit" disabled={busy}>
                  Сохранить задачу
                </Button>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => setAdding(false)}
                >
                  Отмена
                </Button>
              </div>
            </form>
          )}
          <footer className="goal-card__actions">
            {!adding && (
              <Button
                variant="secondary"
                disabled={busy || goal.tasks.length >= 100}
                onClick={() => setAdding(true)}
              >
                Добавить задачу
              </Button>
            )}
            {goal.status === 'PendingReview' &&
            goal.completedTasks === goal.totalTasks &&
            goal.totalTasks > 0 ? (
              <Button
                disabled={busy}
                onClick={() => perform({ type: 'confirm', goalId: goal.id })}
              >
                Отметить цель выполненной
              </Button>
            ) : (
              <p className="muted">
                Завершение доступно после выполнения всех задач
              </p>
            )}
          </footer>
        </>
      )}
      {cancel && (
        <Dialog
          title="Удалить цель?"
          description={`Цель «${goal.title}» будет отменена и исключена из прогресса.`}
          onClose={() => {
            if (!busy) setCancel(false);
          }}
        >
          {failure && (
            <p role="alert" className="field__error">
              {failure}
            </p>
          )}
          <div className="goals-actions">
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => setCancel(false)}
            >
              Не удалять
            </Button>
            <Button
              disabled={busy}
              onClick={() => {
                void run({ type: 'cancel', goalId: goal.id })
                  .then(() => setCancel(false))
                  .catch(() => undefined);
              }}
            >
              Удалить цель
            </Button>
          </div>
        </Dialog>
      )}
    </article>
  );
}
