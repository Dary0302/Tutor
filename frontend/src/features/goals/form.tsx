import { useFieldArray, useForm } from 'react-hook-form';
import { useGoalSkills, goalError } from '@/entities/goals';
import type { createApiClient, CreateGoalInput } from '@/shared/api';
import { Button, Input, Select } from '@/shared/ui';
import { GoalFailure } from './status';
type Draft = { title: string; skillId: string; tasks: { name: string }[] };
export const nameRules = {
  validate: (value: string) => value.trim().length > 0 || 'Заполните поле.',
  maxLength: { value: 255, message: 'Не более 255 символов.' },
};
export function GoalForm({
  api,
  userId,
  pairId,
  busy,
  onCreate,
}: {
  api: ReturnType<typeof createApiClient>;
  userId: string;
  pairId: string;
  busy: boolean;
  onCreate: (input: CreateGoalInput) => Promise<unknown>;
}) {
  const skills = useGoalSkills(api, userId, '');
  const form = useForm<Draft>({
    defaultValues: {
      title: '',
      skillId: '',
      tasks: [{ name: '' }, { name: '' }],
    },
  });
  const tasks = useFieldArray({ control: form.control, name: 'tasks' });
  const options = skills.data?.pages.flatMap((p) => p.items) ?? [];
  const disabled = busy || form.formState.isSubmitting;
  return (
    <form
      className="goal-form goals-card"
      aria-labelledby="new-goal-title"
      noValidate
      onSubmit={form.handleSubmit(async (draft) => {
        try {
          await onCreate({
            pairId,
            skillId: draft.skillId,
            title: draft.title.trim(),
            description: '',
            tasks: draft.tasks.map((t) => ({ name: t.name.trim() })),
          });
          form.reset();
        } catch (error) {
          form.setError('root.server', { message: goalError(error) });
        }
      })}
    >
      <h2 id="new-goal-title">Новая цель</h2>
      <fieldset disabled={disabled} className="goal-form__fields">
        <legend className="visually-hidden">Параметры новой цели</legend>
        <div className="goal-form__grid">
          <Input
            label="Название цели"
            {...form.register('title', nameRules)}
            error={form.formState.errors.title?.message}
          />
          <div className="goal-form__skill">
            <Select
              label="Навык"
              {...form.register('skillId', { required: 'Выберите навык.' })}
              error={form.formState.errors.skillId?.message}
              disabled={skills.isPending || skills.isError}
            >
              <option value="">
                {skills.isPending ? 'Загрузка навыков…' : 'Выберите навык'}
              </option>
              {options.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            {!skills.isPending && !skills.isError && !options.length && (
              <p className="muted">Навыки не найдены.</p>
            )}
            {skills.isError && (
              <GoalFailure
                error={skills.error}
                retry={() => void skills.refetch()}
              />
            )}
            {skills.hasNextPage && (
              <Button
                variant="secondary"
                disabled={skills.isFetchingNextPage}
                onClick={() => void skills.fetchNextPage()}
              >
                Загрузить ещё навыки
              </Button>
            )}
          </div>
        </div>
        <h3>Задачи</h3>
        <ol className="goal-form__tasks">
          {tasks.fields.map((task, index) => (
            <li className="goal-form__task" key={task.id}>
              <Input
                label={`Задача ${index + 1}`}
                {...form.register(`tasks.${index}.name`, nameRules)}
                error={form.formState.errors.tasks?.[index]?.name?.message}
              />
              <Button
                variant="secondary"
                className="goals-icon"
                aria-label={`Убрать задачу ${index + 1} из новой цели`}
                disabled={tasks.fields.length === 1}
                onClick={() => tasks.remove(index)}
              >
                <DeleteIcon />
              </Button>
            </li>
          ))}
        </ol>
        <div className="goals-actions">
          <Button
            variant="secondary"
            disabled={tasks.fields.length >= 100}
            onClick={() => tasks.append({ name: '' })}
          >
            Добавить задачу
          </Button>
          <Button
            type="submit"
            disabled={skills.isPending || skills.isError || !options.length}
          >
            {disabled ? 'Сохранение…' : 'Создать цель'}
          </Button>
        </div>
      </fieldset>
      {form.formState.errors.root?.server?.message && (
        <p role="alert" className="field__error">
          {form.formState.errors.root.server.message}
        </p>
      )}
    </form>
  );
}
export function DeleteIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
