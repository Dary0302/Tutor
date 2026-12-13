import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useForm, useFieldArray } from 'react-hook-form';
import { z } from 'zod';
import { useSession } from '@/entities/session';
import { SkillPicker } from '@/entities/skill';
import type { Goal, Skill } from '@/shared/api';
import { Button, Input, LoadingState } from '@/shared/ui';
import { message, useGoalAction, usePartners } from './model';

export function GoalForm({
  goal,
  pairId,
  onSaved,
}: {
  goal?: Goal;
  pairId: string;
  onSaved: () => void;
}) {
  const {
    service: { api },
    data,
  } = useSession();
  const [skill, setSkill] = useState<Skill | undefined>(
    goal && { id: goal.skillId, name: goal.skillName },
  );
  const action = useGoalAction();
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      title: goal?.title ?? '',
      description: goal?.description ?? '',
      tasks: goal?.tasks.map((t) => ({ name: t.name, taskId: t.id })) ?? [
        { name: '', taskId: '' },
      ],
    },
  });
  const tasks = useFieldArray({ control, name: 'tasks' });
  const rules = { required: true, validate: (v: string) => !!v.trim() };
  return (
    <form
      className="card preview-stack goal-card"
      onSubmit={handleSubmit((values) => {
        if (!skill) return;
        const body = {
          title: values.title.trim(),
          description: values.description.trim(),
          skillId: skill.id,
        };
        action.mutate(
          () =>
            goal
              ? api.editGoal(goal.id, {
                  ...body,
                  tasks: Object.fromEntries(
                    values.tasks.map((t) => [t.taskId, t.name.trim()]),
                  ),
                })
              : api.createGoal({
                  ...body,
                  pairId,
                  tasks: values.tasks.map((t) => ({ name: t.name.trim() })),
                }),
          {
            onSuccess: () => {
              reset();
              setSkill(undefined);
              onSaved();
            },
          },
        );
      })}
    >
      <h2>{goal ? 'Изменить цель' : 'Новая цель'}</h2>
      <fieldset className="preview-stack" disabled={action.isPending}>
        <Input
          label="Название цели *"
          required
          maxLength={255}
          {...register('title', rules)}
        />
        <Input label="Описание" maxLength={255} {...register('description')} />
        <div className="actions">
          <strong>{skill?.name ?? 'Навык *'}</strong>
          <SkillPicker
            userId={data?.id}
            load={api.skills}
            forGoals
            choose={setSkill}
            label={skill ? 'Изменить навык' : 'Выбрать навык'}
          />
        </div>
        {tasks.fields.map((field, i) => (
          <div className="actions" key={field.id}>
            <Input
              label={'Задача ' + (i + 1)}
              required
              maxLength={255}
              {...register(`tasks.${i}.name`, rules)}
            />
            {!goal && tasks.fields.length > 1 && (
              <Button variant="secondary" onClick={() => tasks.remove(i)}>
                Убрать
              </Button>
            )}
          </div>
        ))}
        {!goal && tasks.fields.length < 100 && (
          <Button
            variant="secondary"
            onClick={() => tasks.append({ name: '', taskId: '' })}
          >
            + Добавить задачу
          </Button>
        )}
        {Object.keys(errors).length > 0 && (
          <p role="alert">Заполните название цели и все задачи.</p>
        )}
        {action.isError && <p role="alert">{message(action.error)}</p>}
        <Button type="submit" disabled={!skill || action.isPending}>
          {goal ? 'Сохранить изменения' : 'Создать цель'}
        </Button>
      </fieldset>
    </form>
  );
}

function ReturnForm({ goal, onSaved }: { goal: Goal; onSaved: () => void }) {
  const {
    service: { api },
  } = useSession();
  const action = useGoalAction();
  const [invalid, setInvalid] = useState(false);
  return (
    <form
      className="card preview-stack"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const ids = form.getAll('task').map(String);
        const comment = String(form.get('comment') ?? '').trim();
        setInvalid(!ids.length || !comment);
        if (ids.length && comment)
          action.mutate(async () => {
            await api.returnGoal(goal.id, comment, ids);
            onSaved();
          });
      }}
    >
      <h2>{goal.title}</h2>
      <p>Отмеченные задачи нужно будет выполнить повторно.</p>
      {goal.tasks.map((t) => (
        <label key={t.id}>
          <input type="checkbox" name="task" value={t.id} /> {t.name}
        </label>
      ))}
      <label className="field">
        Комментарий наставника *
        <textarea
          className="field__control"
          rows={5}
          name="comment"
          required
          maxLength={2000}
        />
      </label>
      {invalid && <p role="alert">Выберите задачи и укажите комментарий.</p>}
      {action.isError && <p role="alert">{message(action.error)}</p>}
      <Button type="submit" disabled={action.isPending}>
        Вернуть на доработку
      </Button>
    </form>
  );
}

export function Editor() {
  const {
    data,
    service: { api },
  } = useSession();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const id = params.get('id') ?? '';
  const review = params.get('action') === 'return';
  const partners = usePartners();
  const allowed = data?.role === 1 && z.uuid().safeParse(id).success;
  const detail = useQuery({
    queryKey: ['learning', data?.id, 'detail', id],
    enabled: allowed,
    queryFn: ({ signal }) => api.goal(id, signal),
    retry: false,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  });
  if (!data) return <Navigate to="/login" replace />;
  if (data.role !== 1) return <h1>Доступ запрещён</h1>;
  const goal = detail.data;
  const pair = partners.data?.find(
    (p) =>
      p.pairId === goal?.pairId &&
      (!params.has('pair') || params.get('pair') === p.pairId),
  );
  const back = pair
    ? '/goals?pair=' +
      pair.pairId +
      '&page=' +
      (Number(params.get('page')) || 1)
    : '/goals';
  const done = () => navigate(back, { replace: true });
  return (
    <section className="flow">
      <h1>{review ? 'Вернуть цель на доработку?' : 'Редактирование цели'}</h1>
      <Link to={back}>‹ К целям и прогрессу</Link>
      {!allowed ? (
        <p>Выберите цель в разделе «Цели и прогресс».</p>
      ) : detail.isError || partners.isError ? (
        <div role="alert">
          {message(detail.error ?? partners.error)}{' '}
          <Button
            onClick={() => {
              void detail.refetch();
              void partners.refetch();
            }}
          >
            Повторить
          </Button>
        </div>
      ) : detail.isPending || partners.isPending ? (
        <LoadingState />
      ) : !goal ||
        goal.id !== id ||
        !pair ||
        goal.status !== (review ? 3 : 0) ? (
        <p>Цель недоступна для этого действия.</p>
      ) : (
        <div className="two-columns">
          {review ? (
            <ReturnForm key={id} goal={goal} onSaved={done} />
          ) : (
            <GoalForm
              key={id}
              goal={goal}
              pairId={pair.pairId}
              onSaved={done}
            />
          )}
          <aside className="card preview-stack">
            <h2>Подопечный</h2>
            <strong>
              {pair.firstName} {pair.lastName}
            </strong>
            <p>{goal.skillName}</p>
          </aside>
        </div>
      )}
    </section>
  );
}
