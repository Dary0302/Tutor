import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button, Input, Select } from '@/shared/ui';
import { meetings, partners } from './fixtures';

const titles: Record<string, string> = {
  support: 'Обращение к куратору',
  review: 'Отзыв о наставнике',
  finish: 'Завершение наставничества',
  session: 'Детали сессии',
  move: 'Перенос сессии',
  cancel: 'Отмена сессии',
  confirm: 'Подтверждение проведения сессии',
};
const submit: Record<string, string> = {
  support: 'Отправить обращение',
  review: 'Отправить отзыв',
  finish: 'Завершить наставничество',
  move: 'Сохранить новое время',
  cancel: 'Отменить сессию',
  confirm: 'Подтвердить проведение',
};

export function ParticipantForm({
  page,
  role,
}: {
  page: string;
  role: number;
}) {
  const [params] = useSearchParams();
  const [done, setDone] = useState(false);
  const requested = Number(params.get('event') ?? 0);
  const event =
    Number.isInteger(requested) &&
    requested >= 0 &&
    requested < (role ? 2 : meetings.length)
      ? requested
      : 0;
  const person =
    partners[role]?.[
      page === 'session' ? Number(event === 1) : Number(params.get('id') ?? 0)
    ] ?? partners[role]?.[0];
  const action = params.get('action') ?? '';
  const mode =
    role === 1 &&
    page === 'session' &&
    ['move', 'cancel', 'confirm'].includes(action)
      ? action
      : page;
  const back =
    page === 'session'
      ? mode === 'session'
        ? '/calendar'
        : '/session?event=' + event
      : '/partners';
  const topic = role
    ? ['Разбор ML-проекта', 'Архитектура сервиса'][event]
    : meetings[event];
  const [error, setError] = useState('');
  return (
    <section className="flow">
      <h1>{titles[mode]}</h1>
      <Link to={back}>
        ‹{' '}
        {page === 'session'
          ? mode === 'session'
            ? 'К календарю'
            : 'К деталям сессии'
          : role
            ? 'К моим подопечным'
            : 'К моим наставникам'}
      </Link>
      <div className="two-columns">
        <form
          data-mode={mode}
          className="card flow"
          onSubmit={(e) => {
            e.preventDefault();
            const values = new FormData(e.currentTarget);
            if (
              mode === 'move' &&
              String(values.get('start')) >= String(values.get('end'))
            ) {
              setError('Окончание должно быть позже начала');
              return;
            }

            setError('');
            setDone(true);
          }}
        >
          {mode === 'session' && (
            <>
              <div className="spread">
                <h2>{topic}</h2>
                <span className="pill">Запланирована</span>
              </div>
              <h3>Дата и время</h3>
              <p>
                {[3, 4, 10, 17][event]} ноября 2026 ·{' '}
                {event === 1 ? '19:00–20:00' : '18:00–19:00'}
              </p>
              <h3>Формат</h3>
              <p>Онлайн</p>
              <h3>Описание</h3>
              <p>
                Обсудить проект, проверить выполненные задачи и определить
                дальнейшие шаги.
              </p>
              <div className="actions">
                <Link
                  className="button button--primary"
                  to={'/chat?id=' + Number(event === 1)}
                >
                  Написать
                </Link>
                {role === 1 &&
                  ['move', 'cancel', 'confirm'].map((a) => (
                    <Link
                      className="button button--secondary"
                      key={a}
                      data-action={a}
                      to={'?event=' + event + '&action=' + a}
                    >
                      {a === 'move' ? 'Перенести сессию' : submit[a]}
                    </Link>
                  ))}
              </div>
            </>
          )}
          {mode === 'move' && (
            <>
              <h2>Новое время встречи</h2>
              <div className="form-grid form-grid--preferences">
                <Input type="date" required label="Дата *" />
                <Input type="time" required name="start" label="Начало *" />
                <Input type="time" required name="end" label="Окончание *" />
              </div>
            </>
          )}
          {mode === 'cancel' && (
            <>
              <h2>Отменить сессию?</h2>
              <p>{topic}</p>
            </>
          )}
          {mode === 'confirm' && (
            <>
              <h2>Подтвердите проведение встречи</h2>
              <p>{topic}</p>
              <label>
                <input required type="checkbox" /> Встреча состоялась
              </label>
            </>
          )}
          {mode === 'support' && (
            <>
              <h2>Новое обращение</h2>
              <Select required label="Категория *">
                <option value="">Выберите категорию</option>
                <option>Расписание встреч</option>
                <option>Взаимодействие в паре</option>
                <option>Другое</option>
              </Select>
              <Select label="Связанный участник">
                {partners[role]?.map((p) => (
                  <option key={p.name}>{p.name}</option>
                ))}
              </Select>
              <Input
                label="Тема *"
                placeholder="Кратко опишите вопрос"
                required
              />
            </>
          )}
          {mode === 'review' && (
            <>
              <h2>Оцените работу наставника</h2>
              <p>Выберите от 1 до 5 по каждому критерию.</p>
              {['Полезность', 'Коммуникация', 'Пунктуальность'].map((label) => (
                <fieldset className="actions" key={label}>
                  <legend>{label} *</legend>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <label key={n} className="pill">
                      <input required type="radio" name={label} value={n} /> {n}
                    </label>
                  ))}
                </fieldset>
              ))}
            </>
          )}
          {mode === 'finish' && (
            <>
              <h2>Завершить наставничество?</h2>
              <p>
                После завершения нельзя будет планировать новые сессии в этой
                паре.
              </p>
              <Select required label="Причина завершения *">
                <option value="">Выберите причину</option>
                <option>Цель достигнута</option>
                <option>Изменилось расписание</option>
                <option>Другое</option>
              </Select>
            </>
          )}
          {mode !== 'session' && (
            <>
              <label className="field">
                {mode === 'support'
                  ? 'Описание *'
                  : mode === 'move'
                    ? 'Причина переноса'
                    : mode === 'cancel'
                      ? 'Причина отмены *'
                      : 'Комментарий'}
                <textarea
                  rows={5}
                  required={['support', 'cancel'].includes(mode)}
                  className="field__control"
                />
              </label>
              <div className="actions">
                <Button disabled={done} type="submit">
                  {submit[mode]}
                </Button>
                <Link to={back}>Отмена</Link>
              </div>
              {error && <p role="alert">{error}</p>}
              <small role="status">
                {done
                  ? 'Демонстрация завершена. Данные не отправлены.'
                  : 'Демонстрационная форма без отправки данных.'}
              </small>
            </>
          )}
        </form>
        <aside className="card flow">
          <h2>
            {mode === 'support' ? 'Когда обращаться к куратору?' : 'Участник'}
          </h2>
          {mode === 'support' ? (
            <p>
              Если не получается согласовать время встречи, возникли сложности в
              общении или вопросы о работе платформы. Опишите ситуацию без
              лишних персональных данных.
            </p>
          ) : (
            <>
              <strong>{person?.name}</strong>
              <p>{person?.job}</p>
              <h3>Текущая цель</h3>
              <p>{person?.goal}</p>
              <progress value={5} max={10} />
              <Link to="/goals">Цели и прогресс</Link>
              <Link to="/support">Обратиться к куратору</Link>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}
