import { Fragment, useState, useRef, useLayoutEffect, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  useInfiniteQuery,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useSession } from '@/entities/session';
import { Button, Input, LoadingState } from '@/shared/ui';
import { ApiError, type Conversation, type ChatMessage } from '@/shared/api';
import { Avatar, Problem, partnerName, fresh, usePairs } from './participants';

const limit = 50;
const day = (stamp: string) =>
  new Date(stamp).toLocaleDateString('ru', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
function Thread({
  dialog,
  name,
  mentor,
  draft,
  change,
}: {
  dialog: Conversation;
  name: string;
  mentor: boolean;
  draft: string;
  change: (text: string) => void;
}) {
  const {
    data,
    service: { api },
  } = useSession();
  const cache = useQueryClient();
  const id = dialog.pairId;
  const key = ['chats', data?.id, 'history', id];
  const feed = useInfiniteQuery({
    ...fresh,
    queryKey: key,
    initialPageParam: 0,
    queryFn: ({ signal, pageParam }) =>
      api.history(id, pageParam, limit, signal),
    getNextPageParam: (page, _pages, offset) =>
      page.length === limit ? offset + limit : undefined,
  });
  const latest = dialog.lastMessage?.id;
  const previous = useRef(latest);
  const { refetch } = feed;
  useEffect(() => {
    if (previous.current !== latest && !feed.isFetching) {
      previous.current = latest;
      void refetch();
    }
  }, [latest, feed.isFetching, refetch]);
  const scroll = useRef<HTMLDivElement>(null);
  const anchor = useRef<{ height: number; top: number } | null>(null);
  const follow = useRef(true);
  const send = useMutation({
    retry: false,
    mutationFn: (body: string) => api.sendMessage(id, body),
    onSuccess: async (message) => {
      follow.current = true;
      change('');
      cache.setQueryData<typeof feed.data>(
        key,
        (old) =>
          old && {
            ...old,
            pages: old.pages.map((p, i) => (i === 0 ? [message, ...p] : p)),
          },
      );
      await cache.invalidateQueries({ queryKey: ['chats', data?.id] });
    },
    onError: () => cache.invalidateQueries({ queryKey: ['chats', data?.id] }),
  });
  const messages = Array.from(
    new Map(
      (feed.data?.pages.flat() ?? []).map((m) => [m.id, m] as const),
    ).values(),
  ).reverse();
  const first = messages[0]?.id,
    last = messages.at(-1)?.id;
  useLayoutEffect(() => {
    const box = scroll.current;
    if (!box) return;
    if (anchor.current && !feed.isFetchingNextPage) {
      box.scrollTop =
        anchor.current.top + box.scrollHeight - anchor.current.height;
      anchor.current = null;
    } else if (follow.current) box.scrollTop = box.scrollHeight;
  }, [first, last, feed.isFetchingNextPage]);
  const closed = dialog.status !== 0;
  const refused = send.error instanceof ApiError && send.error.status === 409;
  const blocked =
    feed.error instanceof ApiError && [403, 404].includes(feed.error.status);
  function bubble(m: ChatMessage, i: number) {
    return (
      <Fragment key={m.id}>
        {(!i || day(messages[i - 1]!.createdAt) !== day(m.createdAt)) && (
          <small className="chat-date">{day(m.createdAt)}</small>
        )}
        <p className={m.authorId === data?.id ? 'bubble outgoing' : 'bubble'}>
          {m.text}
          <small>
            {new Date(m.createdAt).toLocaleTimeString('ru', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </small>
        </p>
      </Fragment>
    );
  }
  return (
    <article className="card flow">
      <header className="profile-heading">
        <Avatar name={name} />
        <div>
          <h2>{name}</h2>
          <p>{mentor ? 'Ваш подопечный' : 'Ваш наставник'}</p>
        </div>
        <Link to={mentor ? '/student?id=' + id : '/partners#pair-' + id}>
          Профиль
        </Link>
      </header>
      <div
        className="flow chat-history"
        ref={scroll}
        onScroll={(e) => {
          const box = e.currentTarget;
          follow.current =
            box.scrollHeight - box.scrollTop - box.clientHeight < 50;
        }}
      >
        {feed.isPending && <LoadingState />}
        {feed.isError && (
          <Problem error={feed.error} retry={() => void refetch()} />
        )}
        {!blocked && feed.hasNextPage && (
          <Button
            variant="secondary"
            disabled={feed.isFetching}
            onClick={() => {
              const box = scroll.current;
              if (box)
                anchor.current = {
                  height: box.scrollHeight,
                  top: box.scrollTop,
                };
              void feed.fetchNextPage();
            }}
          >
            Загрузить предыдущие
          </Button>
        )}
        {!blocked && messages.map(bubble)}
        {feed.isSuccess && !messages.length && <p>Нет сообщений</p>}
      </div>
      {send.isError && !closed && !refused && <Problem error={send.error} />}
      {closed || refused ? (
        <>
          <p>Наставничество завершено. Переписка доступна только для чтения.</p>
          {draft && <p>Не отправлено: {draft}</p>}
          {!mentor && <Link to={'/review?id=' + id}>Оставить отзыв</Link>}
        </>
      ) : (
        !blocked && (
          <form
            className="spread"
            onSubmit={(e) => {
              e.preventDefault();
              if (!send.isPending && draft.trim()) send.mutate(draft.trim());
            }}
          >
            <Input
              required
              label="Сообщение"
              placeholder="Напишите сообщение…"
              name="message"
              maxLength={4000}
              value={draft}
              disabled={send.isPending}
              onChange={(e) => change(e.target.value)}
            />
            <Button type="submit" disabled={send.isPending || !draft.trim()}>
              Отправить
            </Button>
          </form>
        )
      )}
    </article>
  );
}
export function Chat() {
  const {
    data,
    service: { api },
  } = useSession();
  const mentor = data?.role === 1;
  const [params] = useSearchParams();
  const [initial, setInitial] = useState<string>();
  const [search, setSearch] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const pairs = usePairs();
  const dialogs = useQuery({
    ...fresh,
    queryKey: ['chats', data?.id, 'dialogs'],
    queryFn: ({ signal }) => api.dialogs(signal),
    refetchInterval: 5000,
    refetchIntervalInBackground: false,
  });
  const rows = dialogs.data ?? [];
  const missing = rows.filter(
    (d) =>
      d.status !== 0 ||
      (!pairs.isPending && !pairs.data?.some((p) => p.id === d.pairId)),
  );
  const details = useQueries({
    queries: missing.map((d) => ({
      queryKey: ['pairs', data?.id, d.pairId],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api.pairDetails(d.pairId, signal),
      retry: false,
    })),
  });
  const byId = new Map(pairs.data?.map((p) => [p.id, p]));
  for (const detail of details)
    if (detail.data && !detail.isError) byId.set(detail.data.id, detail.data);
  const contacts = rows.map((d) => ({
    dialog: d,
    name: partnerName(byId.get(d.pairId), mentor),
  }));
  const first = rows[0]?.pairId;
  useEffect(() => {
    if (first && !initial) setInitial(first);
  }, [first, initial]);
  const id = params.get('id') ?? initial ?? first;
  const selected = contacts.find((c) => c.dialog.pairId === id);
  const matches = contacts.filter((c) =>
    c.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <section className="flow">
      <h1>{mentor ? 'Чат с подопечными' : 'Чат с наставниками'}</h1>
      <p>Общайтесь по учебным вопросам и обсуждайте ближайшие встречи.</p>
      <Link to="/partners">
        ‹ {mentor ? 'К моим подопечным' : 'К моим наставникам'}
      </Link>
      {dialogs.isPending ? (
        <LoadingState />
      ) : dialogs.isError &&
        (!dialogs.data ||
          (dialogs.error instanceof ApiError &&
            [403, 404].includes(dialogs.error.status))) ? (
        <Problem error={dialogs.error} retry={() => void dialogs.refetch()} />
      ) : (
        <div className="chat">
          <aside className="card flow">
            <h2>Диалоги</h2>
            <input
              className="field__control"
              aria-label="Поиск по имени"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по имени"
            />
            {dialogs.isError && (
              <Problem
                error={dialogs.error}
                retry={() => void dialogs.refetch()}
              />
            )}
            {matches.map(({ dialog: d, name }) => (
              <Link
                key={d.pairId}
                className={d.pairId === id ? 'contact selected' : 'contact'}
                to={'?id=' + d.pairId}
              >
                <Avatar name={name} />
                <span>
                  {name}
                  <small>{d.lastMessage?.text || 'Нет сообщений'}</small>
                  {d.status !== 0 && <small>Только чтение</small>}
                </span>
              </Link>
            ))}
            {!matches.length && (
              <p>
                {contacts.length ? 'Никого не найдено' : 'Пока нет диалогов'}
              </p>
            )}
          </aside>
          {selected ? (
            <Thread
              key={selected.dialog.pairId}
              {...selected}
              mentor={mentor}
              draft={drafts[selected.dialog.pairId] ?? ''}
              change={(text) =>
                setDrafts((old) => ({ ...old, [selected.dialog.pairId]: text }))
              }
            />
          ) : (
            <article className="card flow">
              <p>
                {id
                  ? 'Диалог недоступен.'
                  : 'Переписка появится после создания пары.'}
              </p>
            </article>
          )}
        </div>
      )}
    </section>
  );
}
