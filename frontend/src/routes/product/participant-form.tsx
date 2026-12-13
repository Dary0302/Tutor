import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button, Input, Select } from '@/shared/ui';
import { partners } from './fixtures';

const titles: Record<string, string> = {
  support: 'Обращение к куратору',
  review: 'Отзыв о наставнике',
  finish: 'Завершение наставничества',
};
const submit: Record<string, string> = {
  support: 'Отправить обращение',
  review: 'Отправить отзыв',
  finish: 'Завершить наставничество',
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
  const person =
    partners[role]?.[Number(params.get('id') ?? 0)] ?? partners[role]?.[0];
  const mode = page;
  const back = '/partners';
  return (
    <section className="flow">
      <h1>{titles[mode]}</h1>
      <Link to={back}>
        ‹ {role ? 'К моим подопечным' : 'К моим наставникам'}
      </Link>
      <div className="two-columns">
        <form
          data-mode={mode}
          className="card flow"
          onSubmit={(e) => {
            e.preventDefault();
            setDone(true);
          }}
        >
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

          <>
            <label className="field">
              {mode === 'support' ? 'Описание *' : 'Комментарий'}
              <textarea
                rows={5}
                required={mode === 'support'}
                className="field__control"
              />
            </label>
            <div className="actions">
              <Button disabled={done} type="submit">
                {submit[mode]}
              </Button>
              <Link to={back}>Отмена</Link>
            </div>

            <small role="status">
              {done
                ? 'Демонстрация завершена. Данные не отправлены.'
                : 'Демонстрационная форма без отправки данных.'}
            </small>
          </>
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
