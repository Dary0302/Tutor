import { Dialog, Button } from '@/shared/ui';
import {
  mentorName,
  mentorDuration,
  mentorFormat,
  mentorSlots,
} from '@/entities/mentor';
import type { MentorQuestionnaire, Application } from '@/shared/api';

export type ParticipantDetails = {
  form: MentorQuestionnaire | null | undefined;
  role: 'student' | 'mentor';
};

export function Participant({
  form,
  role,
  onDetails,
}: ParticipantDetails & { onDetails: () => void }) {
  return (
    <section className="application-person">
      <h2>{role === 'student' ? 'Менти' : 'Наставник'}</h2>
      <h3>{form ? mentorName(form) : 'Анкета недоступна'}</h3>
      {form?.teacherInfo && (
        <p>
          {[form.teacherInfo.position, form.teacherInfo.placeOfWork]
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}
      <ul className="tags">
        {form?.skills?.map((skill) => (
          <li className="tag" key={skill.name}>
            {skill.name}
          </li>
        ))}
      </ul>
      {role === 'student' && <p>{form?.goalDescription || '—'}</p>}
      <p>
        {role === 'mentor'
          ? `${form?.teacherInfo?.yearsExperience ?? '—'} лет опыта · до ${form?.teacherInfo?.maxStudents ?? '—'} учеников`
          : `${form?.hoursNumberWeek ?? '—'} ч в неделю · ${form ? mentorDuration(form) : '—'}`}
      </p>
      <Button variant="secondary" disabled={!form} onClick={onDetails}>
        Подробнее
        <span className="visually-hidden">
          {' '}
          · {form ? mentorName(form) : 'Анкета недоступна'}
        </span>
      </Button>
    </section>
  );
}

export function ParticipantDialog({
  form,
  role,
  onClose,
}: ParticipantDetails & { onClose: () => void }) {
  return (
    <Dialog
      title={role === 'student' ? 'Анкета менти' : 'Анкета наставника'}
      size="details"
      onClose={onClose}
    >
      <h3>{form ? mentorName(form) : 'Анкета недоступна'}</h3>
      <dl className="approval__details">
        <div>
          <dt>Город</dt>
          <dd>{form?.city || '—'}</dd>
        </div>
        <div>
          <dt>Образование</dt>
          <dd>{form?.education || '—'}</dd>
        </div>
        {form?.teacherInfo && (
          <div>
            <dt>Опыт и нагрузка</dt>
            <dd>
              {form.teacherInfo.yearsExperience} лет · {form.hoursNumberWeek} ч
              в неделю
            </dd>
          </div>
        )}
        <div>
          <dt>
            {role === 'student' ? 'Цель' : 'К каким целям поможет прийти'}
          </dt>
          <dd>{form?.goalDescription || '—'}</dd>
        </div>
        <div>
          <dt>Условия наставничества</dt>
          <dd>
            {form
              ? `${mentorFormat(form)} · ${mentorDuration(form)} · ${form.hoursNumberWeek} ч в неделю`
              : '—'}
          </dd>
        </div>
        <div>
          <dt>Доступное время</dt>
          <dd>{form ? mentorSlots(form).join(' · ') || '—' : '—'}</dd>
        </div>
        <div>
          <dt>Навыки</dt>
          <dd>{form?.skills?.map(({ name }) => name).join(', ') || '—'}</dd>
        </div>
      </dl>
    </Dialog>
  );
}

export function RequestParticipant({
  form,
  application,
}: Pick<ParticipantDetails, 'form'> & {
  application: Pick<
    Application,
    'compatibility' | 'commonSlots' | 'commonMonths'
  >;
}) {
  const names = [form?.firstName?.trim(), form?.lastName?.trim()].filter(
    Boolean,
  );
  const initials = names
    .map((part) => Array.from(part ?? '')[0])
    .join('')
    .toLocaleUpperCase('ru');
  return (
    <>
      <header className="request-person">
        <span aria-hidden="true" className="request-person__avatar">
          {initials || 'М'}
        </span>
        <div>
          <h2>{names.join(' ') || (form ? 'Менти' : 'Анкета недоступна')}</h2>
          {form?.education && <p>{form.education}</p>}
        </div>
        <span className="request-person__badge">Новая заявка</span>
      </header>
      <div className="request-info">
        {(form?.goalDescription || !!form?.skills?.length) && (
          <section>
            {form.goalDescription && (
              <>
                <h3>Цель наставничества</h3>
                <p>{form.goalDescription}</p>
              </>
            )}
            {!!form.skills?.length && (
              <ul className="tags">
                {form.skills.map((skill) => (
                  <li className="request-person__badge" key={skill.name}>
                    {skill.name}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        <ApplicationMatch application={application} inline />
      </div>
    </>
  );
}

export function ApplicationMatch({
  application,
  inline = false,
}: {
  inline?: boolean;
  application: Pick<
    Application,
    'compatibility' | 'commonSlots' | 'commonMonths'
  >;
}) {
  const { compatibility, commonSlots, commonMonths } = application;
  const slots = mentorSlots({ availability: commonSlots ?? null });
  if (compatibility == null && !slots.length && !commonMonths) return null;
  return (
    <section className="application-person application-person--match">
      {compatibility != null &&
        (inline ? (
          <h3 className="request-info__score">
            Совместимость · {compatibility}%
          </h3>
        ) : (
          <>
            <h2>Совместимость</h2>
            <strong className="match">{compatibility}%</strong>
          </>
        ))}
      {slots.length > 0 && (
        <>
          <h3>Общие слоты</h3>
          <p>
            {(inline
              ? slots.map((slot) => slot.replace(' ', ', '))
              : slots
            ).join(' · ')}
          </p>
        </>
      )}
      {commonMonths && (
        <p className="application-person__duration">
          Сроки совпадают · {commonMonths.min}
          {commonMonths.min !== commonMonths.max && '–' + commonMonths.max} мес.
        </p>
      )}
    </section>
  );
}
