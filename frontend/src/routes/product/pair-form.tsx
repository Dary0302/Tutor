import { Link, useSearchParams } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/entities/session';
import { ApiError } from '@/shared/api';
import { Button, LoadingState, Select } from '@/shared/ui';
import {
  usePair,
  partnerName,
  subtitle,
  Problem,
  CurrentGoal,
} from './participants';

const scores = ['Полезность', 'Коммуникация', 'Пунктуальность'];
export function PairForm({ review }: { review: boolean }) {
  const {
    data,
    service: { api },
  } = useSession();
  const [params] = useSearchParams();
  const id = params.get('id') ?? '';
  const pair = usePair(id);
  const cache = useQueryClient();
  const mentor = data?.role === 1;
  const action = useMutation({
    retry: false,
    mutationFn: async (values: FormData) => {
      const comment = String(values.get('comment') ?? '').trim() || null;
      if (review) {
        const rating = (index: number) => Number(values.get('rating' + index));
        await api.reviewPair(id, {
          usefulness: rating(0),
          communication: rating(1),
          punctuality: rating(2),
          comment,
        });
      } else {
        const reason = Number(values.get('reason'));
        if (reason !== 0 && reason !== 1 && reason !== 2) throw new Error();
        await api.endPair(id, { reason, comment });
      }
    },
    onSettled: () =>
      Promise.all(
        [
          'pairs',
          'learning',
          'schedule',
          'chats',
          'mentor-search',
          'mentor-questionnaire',
        ].map((key) => cache.invalidateQueries({ queryKey: [key] })),
      ),
  });
  const conflict =
    action.error instanceof ApiError && action.error.status === 409;
  const p = pair.data;
  const allowed = p && (review ? p.status !== 0 : p.status === 0);
  const heading = review
    ? 'Оцените работу наставника'
    : 'Завершить наставничество?';
  return (
    <section className="flow">
      <h1>{review ? 'Отзыв о наставнике' : 'Завершение наставничества'}</h1>
      <Link to="/partners">
        ‹ {mentor ? 'К моим подопечным' : 'К моим наставникам'}
      </Link>
      {action.isSuccess ? (
        <div className="card flow">
          <h2>{review ? 'Отзыв отправлен' : 'Наставничество завершено'}</h2>
          {!review && !mentor && (
            <Link className="button button--primary" to={'/review?id=' + id}>
              Оставить отзыв
            </Link>
          )}
          <Link to={'/chat?id=' + id}>Открыть переписку</Link>
        </div>
      ) : pair.isPending ? (
        <LoadingState />
      ) : pair.isError || !p ? (
        <div className="card flow">
          <h2>{heading}</h2>
          <Problem error={pair.error} retry={() => void pair.refetch()} />
        </div>
      ) : (
        <div className="two-columns">
          <form
            className="card flow"
            data-mode={review ? 'review' : 'finish'}
            onSubmit={(e) => {
              e.preventDefault();
              if (allowed && !action.isPending)
                action.mutate(new FormData(e.currentTarget));
            }}
          >
            <h2>{heading}</h2>
            {conflict ? (
              <p role="alert">
                {review
                  ? 'Отзыв уже отправлен или оценка недоступна.'
                  : 'Состояние пары изменилось. Обновите страницу.'}
              </p>
            ) : (
              action.isError && <Problem error={action.error} />
            )}
            {!allowed && !action.isPending ? (
              <p>
                {review
                  ? 'Оставить отзыв можно после завершения наставничества.'
                  : 'Наставничество уже завершено.'}
              </p>
            ) : (
              <>
                <fieldset
                  className="flow pair-fields"
                  disabled={action.isPending || conflict}
                >
                  {review ? (
                    <>
                      <p>Выберите от 1 до 5 по каждому критерию.</p>
                      {scores.map((label, i) => (
                        <fieldset className="actions" key={label}>
                          <legend>{label} *</legend>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <label key={n} className="pill">
                              <input
                                required
                                type="radio"
                                name={'rating' + i}
                                value={n}
                              />{' '}
                              {n}
                            </label>
                          ))}
                        </fieldset>
                      ))}
                    </>
                  ) : (
                    <>
                      <p>
                        Все запланированные сессии, которые ещё не закончились,
                        будут отменены. Переписка останется доступной только для
                        чтения.
                      </p>
                      <Select
                        label="Причина завершения *"
                        name="reason"
                        required
                        defaultValue=""
                      >
                        <option value="" disabled>
                          Выберите причину
                        </option>
                        <option value="0">Цели достигнуты</option>
                        <option value="1">По инициативе участника</option>
                        <option value="2">Другое</option>
                      </Select>
                    </>
                  )}
                  <label className="field">
                    Комментарий
                    <textarea
                      name="comment"
                      rows={5}
                      maxLength={2000}
                      className="field__control"
                    />
                  </label>
                  <div className="actions">
                    <Button type="submit">
                      {review ? 'Отправить отзыв' : 'Завершить наставничество'}
                    </Button>
                    <Link to={review ? '/chat?id=' + id : '/partners'}>
                      Отмена
                    </Link>
                  </div>
                </fieldset>
              </>
            )}
          </form>
          <aside className="card flow">
            <h2>Участник</h2>
            <strong>{partnerName(p, mentor)}</strong>
            <p>{subtitle(p)}</p>
            {p.status === 0 && (
              <>
                <CurrentGoal id={id} />
                <Link to={'/goals?pair=' + id}>Цели и прогресс</Link>
              </>
            )}
            <Link to="/support">Обратиться к куратору</Link>
          </aside>
        </div>
      )}
    </section>
  );
}
