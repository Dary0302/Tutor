import { useState } from 'react';
import { Link } from 'react-router';
import { Button, Input, Select } from '@/shared/ui';
import { partnerName, usePairs } from './participants';
export function ParticipantForm({
  page,
  role,
}: {
  page: string;
  role: number;
}) {
  const [done, setDone] = useState(false);
  const pairs = usePairs();
  const mode = page;
  const back = '/partners';
  return (
    <section className="flow">
      <h1>Обращение к куратору</h1>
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
          <h2>Новое обращение</h2>
          <Select required label="Категория *">
            <option value="">Выберите категорию</option>
            <option>Расписание встреч</option>
            <option>Взаимодействие в паре</option>
            <option>Другое</option>
          </Select>
          <Select label="Связанный участник">
            {pairs.data?.map((p) => (
              <option key={p.id}>{partnerName(p, role === 1)}</option>
            ))}
          </Select>
          <Input label="Тема *" placeholder="Кратко опишите вопрос" required />
          <label className="field">
            Описание *
            <textarea rows={5} required className="field__control" />
          </label>
          <div className="actions">
            <Button disabled={done} type="submit">
              Отправить обращение
            </Button>
            <Link to={back}>Отмена</Link>
          </div>

          <small role="status">
            {done
              ? 'Демонстрация завершена. Данные не отправлены.'
              : 'Демонстрационная форма без отправки данных.'}
          </small>
        </form>
        <aside className="card flow">
          <h2>Когда обращаться к куратору?</h2>
          <p>
            Если не получается согласовать время встречи, возникли сложности в
            общении или вопросы о работе платформы. Опишите ситуацию без лишних
            персональных данных.
          </p>
        </aside>
      </div>
    </section>
  );
}
