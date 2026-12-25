import { useSession } from '@/entities/session';
import { SkillPicker } from '@/entities/skill';
import { Dialog, Button, Input, Select } from '@/shared/ui';
import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  experienceOptions,
  normalizeFilters,
  ratingOptions,
  validateHours,
  weekdays,
} from './criteria';

export function SearchFilters({
  applied,
  onApply,
}: {
  applied: URLSearchParams;
  onApply: (filters: URLSearchParams) => void;
}) {
  const session = useSession();
  const [skills, setSkills] = useState(() =>
    applied
      .getAll('skill')
      .map((id) => ({ id, name: applied.get('skill-' + id) || id })),
  );
  const [duration, setDuration] = useState(applied.getAll('duration'));
  const [editing, setEditing] = useState<string[]>();
  const [errors, setErrors] = useState<{
    hoursFrom?: string;
    hoursTo?: string;
  }>({});

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const errors = validateHours(form, data);
    setErrors(errors);
    if (errors.hoursFrom || errors.hoursTo) return;
    onApply(normalizeFilters(data));
  }

  return (
    <form
      aria-label="Фильтры"
      className="card search-filters"
      noValidate
      onSubmit={submit}
    >
      <h2>Фильтры</h2>
      <fieldset className="search-filters__group">
        <legend>Навыки</legend>
        <div className="tags">
          {skills.map((skill) => (
            <span className="tag" key={skill.id}>
              <input type="hidden" name="skill" value={skill.id} />
              <input
                type="hidden"
                name={'skill-' + skill.id}
                value={skill.name}
              />
              <button
                type="button"
                aria-label={'Удалить навык ' + skill.name}
                onClick={() =>
                  setSkills(skills.filter((x) => x.id !== skill.id))
                }
              >
                {skill.name} ×
              </button>
            </span>
          ))}
        </div>
        <SkillPicker
          load={session.service.api.skills}
          userId={session.data?.id}
          selected={skills.map((x) => x.id)}
          choose={(skill) => setSkills([...skills, skill])}
        />
      </fieldset>
      <Select
        name="format"
        label="Формат встреч"
        defaultValue={applied.get('format') ?? ''}
      >
        <option value="">Любой</option>
        <option value="0">Онлайн</option>
        <option value="1">Очно</option>
        <option value="2">Гибридный</option>
      </Select>
      <Select
        name="experience"
        label="Опыт"
        defaultValue={applied.get('experience') ?? ''}
      >
        {experienceOptions.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </Select>
      <fieldset className="search-filters__group">
        <legend>Длительность</legend>
        {duration.map((m) => (
          <input key={m} type="hidden" name="duration" value={m} />
        ))}
        <button
          type="button"
          className="field__control spread"
          aria-label="Выбрать длительность"
          onClick={() => setEditing(duration)}
        >
          {duration.map((m) => m + ' мес.').join(', ') || 'Любая'}
          <span>⌄</span>
        </button>
        {editing && (
          <Dialog
            title="Длительность"
            description="Можно выбрать несколько"
            onClose={() => setEditing(undefined)}
          >
            <div className="flow">
              {['1', '3', '6'].map((m) => (
                <label key={m}>
                  <input
                    type="checkbox"
                    checked={editing.includes(m)}
                    onChange={(e) =>
                      setEditing(
                        e.target.checked
                          ? [...editing, m].sort()
                          : editing.filter((x) => x !== m),
                      )
                    }
                  />{' '}
                  {m} мес.
                </label>
              ))}
              <Button
                onClick={() => {
                  setDuration(editing);
                  setEditing(undefined);
                }}
              >
                Применить
              </Button>
            </div>
          </Dialog>
        )}
      </fieldset>
      <fieldset className="search-filters__group">
        <legend>Дни недели</legend>
        <ul className="search-filters__days">
          {weekdays.map(([day, label, name]) => (
            <li key={day}>
              <label className="search-filters__day">
                <input
                  type="checkbox"
                  name="day"
                  value={day}
                  aria-label={name}
                  defaultChecked={applied.getAll('day').includes(String(day))}
                />
                <span>{label}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <Select
        name="places"
        label="Есть свободные места"
        defaultValue={applied.get('places') ?? ''}
      >
        <option value="">Неважно</option>
        <option value="true">Да</option>
        <option value="false">Нет</option>
      </Select>
      <fieldset className="search-filters__group">
        <legend>Часов в неделю</legend>
        <div className="search-filters__range">
          <Input
            label="От"
            name="hoursFrom"
            type="number"
            min={0}
            max={168}
            step="any"
            defaultValue={applied.get('hoursFrom') ?? ''}
            error={errors.hoursFrom}
          />
          <Input
            label="До"
            name="hoursTo"
            type="number"
            min={0}
            max={168}
            step="any"
            defaultValue={applied.get('hoursTo') ?? ''}
            error={errors.hoursTo}
          />
        </div>
      </fieldset>
      <Input
        label="Место работы"
        name="workplace"
        maxLength={255}
        defaultValue={applied.get('workplace') ?? ''}
      />
      <Select
        name="rating"
        label="Мин. рейтинг"
        defaultValue={applied.get('rating') ?? ''}
      >
        {ratingOptions.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </Select>
      {applied.size > 0 && (
        <Button
          variant="secondary"
          onClick={() => onApply(new URLSearchParams())}
        >
          Очистить фильтры
        </Button>
      )}
      <Button className="search-filters__apply" type="submit">
        Применить
      </Button>
    </form>
  );
}
