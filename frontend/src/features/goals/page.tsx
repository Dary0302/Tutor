import { useSearchParams } from 'react-router';
import { useEffect } from 'react';
import {
  useGoals,
  useGoalStudents,
  useGoalProgress,
  useGoalAction,
  goalError,
} from '@/entities/goals';
import type { createApiClient } from '@/shared/api';
import { Button, LoadingState, Select } from '@/shared/ui';
import { GoalForm } from './form';
import { GoalCard } from './card';
import { GoalFailure } from './status';

export function GoalsPage({
  api,
  userId,
  mentor,
}: {
  api: ReturnType<typeof createApiClient>;
  userId: string;
  mentor: boolean;
}) {
  const [params, setParams] = useSearchParams();
  const students = useGoalStudents(api, userId, mentor);
  const options = students.data?.pages.flatMap((p) => p.items) ?? [];
  const pairId = mentor
    ? (params.get('pair') ?? options[0]?.pairId)
    : undefined;
  const student = options.find((s) => s.pairId === pairId);
  const firstPairId = options[0]?.pairId;
  useEffect(() => {
    if (!mentor || params.has('pair') || !firstPairId) return;
    setParams(
      (previous) => {
        if (previous.has('pair')) return previous;
        const next = new URLSearchParams(previous);
        next.set('pair', firstPairId);
        return next;
      },
      { replace: true },
    );
  }, [mentor, params, firstPairId, setParams]);
  const rawPage = Number(params.get('page') ?? 1);
  const page =
    Number.isInteger(rawPage) && rawPage > 0 && rawPage <= 214748364
      ? rawPage
      : 1;
  const enabled = !mentor || !!student;
  const goals = useGoals(api, userId, pairId, page, enabled);
  const progress = useGoalProgress(api, userId, pairId, enabled);
  const action = useGoalAction(api, userId);
  const studentName =
    [student?.firstName, student?.lastName].filter(Boolean).join(' ') ||
    'Подопечный без имени';
  const setPage = (value: number) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set('page', String(value));
      return next;
    });
  return (
    <section className="goals-page">
      <header className="goals-page__heading">
        <h1>Цели и прогресс</h1>
        <p className="muted">
          {mentor
            ? 'Создавайте цели для подопечных и отслеживайте развитие их навыков'
            : 'Выполняйте задачи и развивайте навыки вместе с наставником'}
        </p>
      </header>
      <div className="goals-page__selector">
        {mentor ? (
          <>
            <Select
              label="Подопечный"
              value={student ? pairId : ''}
              disabled={students.isPending || action.isPending}
              onChange={(event) =>
                setParams((previous) => {
                  const next = new URLSearchParams(previous);
                  next.set('pair', event.target.value);
                  next.delete('page');
                  return next;
                })
              }
            >
              {!student && (
                <option value="">
                  {students.isPending
                    ? 'Загрузка…'
                    : pairId
                      ? 'Выбранная пара недоступна'
                      : 'Нет активных подопечных'}
                </option>
              )}
              {options.map((s) => (
                <option key={s.pairId} value={s.pairId}>
                  {[s.firstName, s.lastName].filter(Boolean).join(' ') ||
                    'Подопечный без имени'}
                </option>
              ))}
            </Select>
            {students.isError && (
              <GoalFailure
                error={students.error}
                retry={() => void students.refetch()}
              />
            )}
            {students.hasNextPage && (
              <Button
                variant="secondary"
                disabled={students.isFetchingNextPage}
                onClick={() => void students.fetchNextPage()}
              >
                Загрузить ещё подопечных
              </Button>
            )}
          </>
        ) : (
          <Select label="Наставник" disabled value="all">
            <option value="all">Все наставники</option>
          </Select>
        )}
      </div>
      {action.isError &&
        action.variables?.type !== 'create' &&
        action.variables?.type !== 'cancel' && (
          <p role="alert" className="field__error">
            {goalError(action.error)}
          </p>
        )}
      {!enabled ? (
        students.isPending ? (
          <LoadingState />
        ) : (
          !students.isError && (
            <div className="goals-card">
              <h2>
                {pairId
                  ? 'Пара наставничества недоступна'
                  : 'Пока нет активных подопечных'}
              </h2>
              <p>
                {pairId
                  ? 'Выберите подопечного из списка или загрузите следующую страницу списка.'
                  : 'Создание целей станет доступно после утверждения пары наставничества.'}
              </p>
            </div>
          )
        )
      ) : (
        <div className="goals-page__columns" key={pairId ?? 'all'}>
          <section className="goals-page__list" aria-label="Цели">
            {mentor && pairId && (
              <>
                <GoalForm
                  api={api}
                  userId={userId}
                  pairId={pairId}
                  busy={action.isPending}
                  onCreate={async (input) => {
                    await action.mutateAsync({ type: 'create', input });
                    if (page !== 1) setPage(1);
                  }}
                />
                <h2 className="goals-page__student-title">
                  Цели: {studentName}
                </h2>
              </>
            )}
            {goals.isPending ? (
              <LoadingState />
            ) : goals.isError ? (
              <GoalFailure
                error={goals.error}
                retry={() => void goals.refetch()}
              />
            ) : (
              <>
                {!goals.data.items.length && (
                  <div className="goals-card">
                    <h2>Пока нет целей</h2>
                    <p>
                      {mentor
                        ? 'Создайте первую цель для подопечного.'
                        : 'Здесь появятся цели и задачи от наставников.'}
                    </p>
                  </div>
                )}
                {goals.data.items.map((goal) => (
                  <GoalCard
                    key={goal.id}
                    goal={goal}
                    mentor={mentor}
                    busy={action.isPending}
                    run={action.mutateAsync}
                    failure={
                      action.isError &&
                      action.variables?.type === 'cancel' &&
                      action.variables.goalId === goal.id
                        ? goalError(action.error)
                        : undefined
                    }
                  />
                ))}
                {(goals.data.totalPages > 1 || page > 1) && (
                  <nav className="goals-pagination" aria-label="Страницы целей">
                    <Button
                      variant="secondary"
                      disabled={page <= 1 || action.isPending}
                      onClick={() => setPage(page - 1)}
                    >
                      Назад
                    </Button>
                    <span>
                      Страница {page} из {Math.max(goals.data.totalPages, 1)}
                    </span>
                    <Button
                      variant="secondary"
                      disabled={
                        page >= goals.data.totalPages || action.isPending
                      }
                      onClick={() => setPage(page + 1)}
                    >
                      Далее
                    </Button>
                  </nav>
                )}
              </>
            )}
          </section>
          <aside
            className="goals-page__aside"
            aria-label="Прогресс и подсказки"
          >
            <section className="goals-card">
              <h2>Прогресс по навыкам</h2>
              {progress.isPending ? (
                <LoadingState />
              ) : progress.isError ? (
                <GoalFailure
                  error={progress.error}
                  retry={() => void progress.refetch()}
                />
              ) : !progress.data.length ? (
                <p className="muted">Прогресс появится вместе с целями.</p>
              ) : (
                progress.data.map((skill) => (
                  <div className="goal-progress" key={skill.skillId}>
                    <div className="goal-progress__heading">
                      <label htmlFor={`goal-progress-${skill.skillId}`}>
                        {skill.skillName}
                      </label>
                      <strong>{skill.percentage}%</strong>
                    </div>
                    <progress
                      id={`goal-progress-${skill.skillId}`}
                      max={100}
                      value={skill.percentage}
                    />
                    <p>
                      {skill.completedTasks} из {skill.totalTasks} задач
                      выполнено
                    </p>
                  </div>
                ))
              )}
              <p className="muted">
                Прогресс обновляется по выполненным задачам.
              </p>
            </section>
            <section className="goals-card">
              <h2>{mentor ? 'Как завершить цель' : 'Проверка цели'}</h2>
              <p>
                {mentor
                  ? 'Когда менти выполнит все задачи, проверьте результат и подтвердите цель. Выполнение задач отмечает сам менти.'
                  : 'Когда выполнены все задачи, цель автоматически отправляется наставнику. Наставник подтвердит её завершение.'}
              </p>
            </section>
          </aside>
        </div>
      )}
    </section>
  );
}
