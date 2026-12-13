import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button, Dialog, Input } from '@/shared/ui';
import { articles } from './fixtures';

export function Library({ page }: { page: string }) {
  const [params] = useSearchParams();
  const admin = page === 'content';
  const [items, setItems] = useState(articles.slice(0, 3));
  const [remove, setRemove] = useState<number>();
  const [preview, setPreview] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const editor = useRef<HTMLTextAreaElement>(null);
  const key = params.get('id') ?? 'new';
  const draft = drafts[key];
  function setDraft(value: string) {
    setDrafts({ ...drafts, [key]: value });
  }
  function insert(before: string, after: string) {
    const node = editor.current;
    if (!node) return;
    const { selectionStart: start, selectionEnd: end, value } = node;
    setDraft(
      value.slice(0, start) +
        before +
        value.slice(start, end) +
        after +
        value.slice(end),
    );
    node.focus();
    requestAnimationFrame(() =>
      node.setSelectionRange(start + before.length, end + before.length),
    );
  }
  const index = Number(params.get('id') ?? -1);
  const item = page === 'agreement' ? articles[3] : items[index];
  const back = admin ? '/content' : '/faq';
  if (admin && params.has('edit'))
    return (
      <section className="flow">
        <Link to={back}>‹ К контенту</Link>
        <h1>{item ? 'Редактирование статьи' : 'Создание статьи'}</h1>
        <div className={item ? 'two-columns' : 'flow'}>
          <form
            className="card flow"
            data-preview={preview}
            onSubmit={(e) => {
              e.preventDefault();
              setPreview(true);
            }}
          >
            <Input label="Заголовок *" required defaultValue={item?.title} />
            <div className="actions">
              <strong>Текст статьи *</strong>
              <Button
                variant={preview ? 'secondary' : 'primary'}
                onClick={() => setPreview(false)}
              >
                Редактор
              </Button>
              <Button
                variant={preview ? 'primary' : 'secondary'}
                onClick={() => setPreview(true)}
              >
                Предпросмотр
              </Button>
            </div>
            {preview ? (
              <div className="prose">
                {(draft ?? item?.body.join('\n\n') ?? '')
                  .split('\n')
                  .map((line, i) =>
                    line.startsWith('## ') ? (
                      <h2 key={i}>{line.slice(3)}</h2>
                    ) : (
                      <p key={i}>
                        {line
                          .split(
                            /(\*\*[^*]+\*\*|_[^_]+_|\[[^\]]+\]\(https:\/\/[^)]*\))/g,
                          )
                          .map((part, k) =>
                            part.startsWith('**') ? (
                              <strong key={k}>{part.slice(2, -2)}</strong>
                            ) : part.startsWith('_') ? (
                              <em key={k}>{part.slice(1, -1)}</em>
                            ) : part.startsWith('[') &&
                              part.includes('](https://') ? (
                              <u key={k}>{part.slice(1, part.indexOf(']'))}</u>
                            ) : (
                              part
                            ),
                          )}
                      </p>
                    ),
                  )}
              </div>
            ) : (
              <>
                <div className="actions editor-tools">
                  {(
                    [
                      ['B', '**', '**'],
                      ['I', '_', '_'],
                      ['Заголовок', '## ', ''],
                      ['Список', '• ', ''],
                      ['Ссылка', '[', '](https://)'],
                    ] as const
                  ).map(([name, before, after]) => (
                    <Button
                      variant="secondary"
                      key={name}
                      onClick={() => insert(before, after)}
                    >
                      {name}
                    </Button>
                  ))}
                </div>
                <textarea
                  ref={editor}
                  aria-label="Текст статьи *"
                  required
                  className="field__control"
                  rows={14}
                  defaultValue={draft ?? item?.body.join('\n\n')}
                  onChange={(e) => setDraft(e.target.value)}
                />
              </>
            )}
            <div className="row">
              <Button type="submit">
                {item ? 'Сохранить изменения' : 'Опубликовать'}
              </Button>
              <Link to={back} onClick={() => setPreview(false)}>
                Отмена
              </Link>
            </div>
          </form>
          {item && (
            <aside className="card flow">
              <h2>Публикация</h2>
              <p>{item ? 'Опубликовано' : 'Черновик'}</p>
              <p>Демонстрация редактора. Изменения не публикуются.</p>
            </aside>
          )}
          {!item && (
            <small>Демонстрация редактора. Изменения не публикуются.</small>
          )}
        </div>
      </section>
    );
  if (item)
    return (
      <div className="flow">
        <Link to={page === 'agreement' ? '/' : back}>
          ‹{' '}
          {page === 'agreement' ? 'На главную' : admin ? 'К контенту' : 'К FAQ'}
        </Link>
        <div className="two-columns">
          <article className="card flow reading">
            <h1>{item.title}</h1>
            <p>{item.intro}</p>
            {item.body.map((line, i) =>
              line.length < 65 && !/[.?!]$/.test(line) ? (
                <h2
                  className={line === 'Пример' ? 'example-title' : undefined}
                  key={i}
                >
                  {line}
                </h2>
              ) : (
                <p key={i}>{line}</p>
              ),
            )}
          </article>
          <aside className="card flow">
            {item.notes.map((line, i) =>
              i === 0 ? (
                <h2 key={i}>{line}</h2>
              ) : (
                <p
                  className={
                    page !== 'agreement' && i === item.notes.length - 2
                      ? 'recommendation'
                      : undefined
                  }
                  key={i}
                >
                  {line}
                </p>
              ),
            )}
          </aside>
        </div>
      </div>
    );
  return (
    <section className="flow">
      <h1>{admin ? 'Контент' : 'FAQ'}</h1>
      <div className="spread">
        <h2>Статьи платформы</h2>
        {admin && (
          <Link
            className="button button--primary"
            to="?edit"
            onClick={() => setPreview(false)}
          >
            Создать статью
          </Link>
        )}
      </div>
      {items.map(({ title }, i) => (
        <article key={title} className="card spread article-listing">
          <div>
            <h3>{title}</h3>
            <Link to={'?id=' + i}>Читать статью</Link>
          </div>
          <div className="row">
            {admin && (
              <>
                <Link
                  className="button button--secondary"
                  onClick={() => setPreview(false)}
                  to={'?edit&id=' + i}
                >
                  Редактировать
                </Link>
                <Button variant="secondary" onClick={() => setRemove(i)}>
                  Удалить
                </Button>
              </>
            )}
          </div>
        </article>
      ))}
      {remove !== undefined && (
        <Dialog title="Удалить статью?" onClose={() => setRemove(undefined)}>
          <p>{items[remove]?.title}</p>
          <div className="row">
            <Button variant="secondary" onClick={() => setRemove(undefined)}>
              Отмена
            </Button>
            <Button
              onClick={() => {
                setItems(items.filter((_, i) => i !== remove));
                setRemove(undefined);
              }}
            >
              Удалить статью
            </Button>
          </div>
        </Dialog>
      )}
    </section>
  );
}

export function Recovery({ reset }: { reset: boolean }) {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  return (
    <section className="auth">
      <h1 className="auth__title">
        {reset
          ? 'Новый пароль'
          : sent
            ? 'Проверьте почту'
            : 'Восстановление пароля'}
      </h1>
      <form
        className="auth__form"
        data-sent={sent}
        onSubmit={(e) => {
          e.preventDefault();
          const values = new FormData(e.currentTarget);
          if (reset && values.get('password') !== values.get('repeat')) {
            setError('Пароли не совпадают');
            return;
          }
          setError('');
          setSent(true);
        }}
      >
        {sent ? (
          <>
            {reset ? (
              <p>Демонстрация завершена. Пароль не изменён.</p>
            ) : (
              <>
                <p>
                  Если для указанного адреса есть аккаунт, на него придёт ссылка
                  для восстановления пароля.
                </p>
                <Button onClick={() => setSent(false)}>
                  Отправить повторно
                </Button>
                <Link to="/reset">Посмотреть форму нового пароля</Link>
              </>
            )}
          </>
        ) : (
          <>
            {reset ? (
              <>
                <Input
                  required
                  type="password"
                  autoComplete="new-password"
                  name="password"
                  label="Новый пароль"
                />
                <Input
                  required
                  type="password"
                  autoComplete="new-password"
                  name="repeat"
                  label="Повторите пароль"
                />
              </>
            ) : (
              <>
                <p>
                  Введите адрес электронной почты, указанный при регистрации.
                </p>
                <Input
                  required
                  type="email"
                  label="Email *"
                  placeholder="you@mail.ru"
                />
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <Button type="submit">
              {reset ? 'Сохранить пароль' : 'Отправить ссылку'}
            </Button>
          </>
        )}
        <small>Демонстрация без отправки писем и изменения пароля.</small>
        <Link to="/login">Вернуться ко входу</Link>
      </form>
    </section>
  );
}
