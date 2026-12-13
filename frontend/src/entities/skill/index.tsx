import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { createApiClient } from '@/shared/api';
import { Button, Dialog, Input } from '@/shared/ui';
import type { Skill } from '@/shared/api';

export function SkillPicker({
  load,
  userId,
  choose,
  selected = [],
  forGoals = false,
  label = 'Добавить навык',
}: {
  load: ReturnType<typeof createApiClient>['skills'];
  userId: string | undefined;
  choose: (skill: Skill) => void;
  selected?: string[];
  forGoals?: boolean;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (search.trim() === query) return;
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, query]);
  const list = useQuery({
    queryKey: ['skills', userId, forGoals, query, page],
    queryFn: ({ signal }) => load(query, page, forGoals, signal),
    enabled: open && search.trim() === query,
    retry: false,
  });
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          setSearch('');
          setQuery('');
          setPage(1);
          setOpen(true);
        }}
      >
        {label}
      </Button>
      {open && (
        <Dialog title="Выберите навык" onClose={() => setOpen(false)}>
          <div className="preview-stack skill-picker">
            <Input
              label="Поиск навыка"
              value={search}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.preventDefault();
              }}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search.trim() !== query || list.isPending ? (
              <p role="status">Загрузка навыков…</p>
            ) : list.isError ? (
              <>
                <p role="alert">Не удалось загрузить навыки.</p>
                <Button onClick={() => void list.refetch()}>Повторить</Button>
              </>
            ) : (
              <>
                <div className="tags">
                  {list.data.items.map((skill) => (
                    <Button
                      key={skill.id}
                      variant="secondary"
                      disabled={selected.includes(skill.id)}
                      onClick={() => {
                        choose(skill);
                        setOpen(false);
                      }}
                    >
                      {skill.name}
                    </Button>
                  ))}
                </div>
                {!list.data.items.length && <p>Навыки не найдены.</p>}
                {list.data.totalPages > 1 && (
                  <div className="actions">
                    <Button
                      disabled={page === 1}
                      onClick={() => setPage(page - 1)}
                    >
                      Назад
                    </Button>
                    <span>
                      {page} из {list.data.totalPages}
                    </span>
                    <Button
                      disabled={page >= list.data.totalPages}
                      onClick={() => setPage(page + 1)}
                    >
                      Далее
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </Dialog>
      )}
    </>
  );
}
