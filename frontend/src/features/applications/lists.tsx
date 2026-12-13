import { Link } from 'react-router';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useSession } from '@/entities/session';
import { useApplications, useApplicationAction } from '@/entities/applications';
import { Button, LoadingState } from '@/shared/ui';
import {
  Participant,
  RequestParticipant,
  ParticipantDialog,
  ApplicationMatch,
} from './participants';
import type { ParticipantDetails } from './participants';
import { DecisionDialog } from './decision';

function ListState({
  pending,
  failed,
  empty,
  retry,
  children,
}: {
  pending: boolean;
  failed: boolean;
  empty: boolean;
  retry: () => void;
  children: ReactNode;
}) {
  const role = useSession().data?.role;
  if (pending) return <LoadingState />;
  if (failed)
    return (
      <div className="card search-layout__notice">
        <p role="alert">Не удалось загрузить заявки.</p>
        <Button variant="secondary" onClick={retry}>
          Повторить
        </Button>
      </div>
    );
  if (empty)
    return (
      <section className="card empty-panel">
        {role !== 2 && <strong>0</strong>}
        <h2>Заявок пока нет.</h2>
        <p>
          {role === 0
            ? 'Когда вы отправите заявку наставнику, здесь появится её статус. Начните с подбора подходящего наставника.'
            : role === 1
              ? 'Когда менти отправит вам заявку на наставничество, она появится здесь.'
              : 'Новые заявки на наставничество появятся здесь.'}
        </p>
        {role !== 2 && (
          <Link
            className="button button--primary"
            to={role === 0 ? '/search' : '/questionnaire'}
          >
            {role === 0 ? 'Подобрать наставника' : 'Перейти к анкете'}
          </Link>
        )}
      </section>
    );
  return children;
}
function DecisionStep({
  stage,
  decision,
  waiting = false,
}: {
  stage: 'mentor' | 'curator';
  decision: boolean | null | undefined;
  waiting?: boolean;
}) {
  const mentor = stage === 'mentor';
  const state =
    decision === true
      ? 'accepted'
      : decision === false
        ? 'declined'
        : waiting
          ? 'waiting'
          : 'reviewing';
  const labels = {
    accepted: mentor ? 'Принято' : 'Утверждено',
    declined: 'Отклонено',
    waiting: 'Ожидает',
    reviewing: 'Рассматривает',
  };
  return (
    <li data-state={state}>
      <span aria-hidden="true">
        {decision == null ? (mentor ? '1' : '2') : decision ? '✓' : '×'}
      </span>
      <strong>{mentor ? 'Наставник' : 'Куратор'}</strong>
      <p>{labels[state]}</p>
    </li>
  );
}

export function StudentApplications() {
  const { data: session, service } = useSession();
  const query = useApplications(
    session!.id,
    'student',
    service.api.studentApplications,
  );
  const [cancel, setCancel] = useState<string>();
  const [details, setDetails] = useState<ParticipantDetails>();
  return (
    <section className="role-page">
      <header>
        <h1>Мои заявки</h1>
        <p>Просматривайте свои заявки и отслеживайте статус.</p>
      </header>
      <ListState
        pending={query.isPending}
        failed={query.isError}
        empty={!query.data?.length}
        retry={() => void query.refetch()}
      >
        {query.data?.map((application) => {
          const reason = application.reasonForRefusal?.trim();
          const { tutorAccepted } = application;
          const mentorAccepted =
            application.mentorAccepted ??
            (tutorAccepted != null ? true : reason ? false : null);
          const rejected =
            mentorAccepted === false || tutorAccepted === false || !!reason;
          const participant: ParticipantDetails = {
            form: application.questionnaireForm,
            role: 'mentor',
          };
          return (
            <article className="card application-card" key={application.id}>
              <div className="application-card__columns">
                <Participant
                  {...participant}
                  onDetails={() => setDetails(participant)}
                />
                <ApplicationMatch application={application} />
                <section
                  className="application-status"
                  aria-label="Статус заявки"
                >
                  <ol className="application-status__steps">
                    <DecisionStep stage="mentor" decision={mentorAccepted} />
                    <DecisionStep
                      stage="curator"
                      decision={tutorAccepted}
                      waiting={!mentorAccepted}
                    />
                  </ol>
                  {!rejected && !tutorAccepted && (
                    <Button
                      variant="secondary"
                      onClick={() => setCancel(application.id)}
                    >
                      Отменить заявку
                    </Button>
                  )}
                </section>
              </div>
              {reason && (
                <section className="application-card__reason">
                  <h2>Причина отказа</h2>
                  <p>{reason}</p>
                </section>
              )}
            </article>
          );
        })}
      </ListState>
      {cancel && (
        <DecisionDialog
          id={cancel}
          role="student"
          onClose={() => setCancel(undefined)}
        />
      )}
      {details && (
        <ParticipantDialog {...details} onClose={() => setDetails(undefined)} />
      )}
    </section>
  );
}

export function MentorApplications({
  standalone = false,
}: {
  standalone?: boolean;
}) {
  const { data: session, service } = useSession();
  const query = useApplications(
    session!.id,
    'mentor',
    service.api.mentorApplications,
  );
  const action = useApplicationAction(service.api);
  const [refuse, setRefuse] = useState<string>();
  const [details, setDetails] = useState<ParticipantDetails>();
  return (
    <section className={standalone ? 'mentor-requests__list' : 'preview-stack'}>
      {!standalone && (
        <h2 className="mentor-applications-title">
          <span>Заявки на наставничество</span>
          <span className="tag">{query.data?.length ?? '—'} новые</span>
        </h2>
      )}
      <div className={standalone ? 'request-contents' : 'preview-stack'}>
        <ListState
          pending={query.isPending}
          failed={query.isError}
          empty={!query.data?.length}
          retry={() => void query.refetch()}
        >
          {standalone && (
            <section className="card mentor-requests__summary">
              <h2>Новые заявки</h2>
              <strong>{query.data?.length}</strong>
              <p>
                {query.data?.length === 1 ? 'Ожидает' : 'Ожидают'} вашего
                решения
              </p>
            </section>
          )}
          {query.data?.map((application) => {
            const participant: ParticipantDetails = {
              form: application.questionnaireForm,
              role: 'student',
            };
            return (
              <article className="card application-card" key={application.id}>
                {standalone ? (
                  <RequestParticipant
                    form={participant.form}
                    application={application}
                  />
                ) : (
                  <div className="incoming">
                    <Participant
                      {...participant}
                      onDetails={() => setDetails(participant)}
                    />
                    <ApplicationMatch application={application} />
                  </div>
                )}
                {application.letter && <p>{application.letter}</p>}
                <div className="actions">
                  {standalone && (
                    <Button
                      variant="secondary"
                      className="mentor-requests__details"
                      disabled={!participant.form}
                      onClick={() => setDetails(participant)}
                    >
                      Подробнее
                    </Button>
                  )}
                  <Button
                    disabled={action.isPending}
                    onClick={() =>
                      action.mutate({
                        type: 'approve',
                        role: 'mentor',
                        id: application.id,
                      })
                    }
                  >
                    Принять
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={action.isPending}
                    onClick={() => {
                      action.reset();
                      setRefuse(application.id);
                    }}
                  >
                    Отклонить
                  </Button>
                </div>
              </article>
            );
          })}
        </ListState>
        {action.isError && (
          <p role="alert">Не удалось принять заявку. {action.error.message}</p>
        )}
      </div>
      {refuse && (
        <DecisionDialog
          id={refuse}
          role="mentor"
          onClose={() => setRefuse(undefined)}
        />
      )}
      {details && (
        <ParticipantDialog {...details} onClose={() => setDetails(undefined)} />
      )}
    </section>
  );
}

export function CuratorApplications() {
  const { data: session, service } = useSession();
  const query = useApplications(
    session!.id,
    'tutor',
    service.api.curatorApplications,
  );
  const action = useApplicationAction(service.api);
  const [refuse, setRefuse] = useState<string>();
  const [details, setDetails] = useState<ParticipantDetails>();
  return (
    <section className="role-page">
      <header>
        <h1>Очередь на утверждение</h1>
        <p>Рассмотрите заявки на наставничество и примите решение по паре.</p>
      </header>
      <ListState
        pending={query.isPending}
        failed={query.isError}
        empty={!query.data?.length}
        retry={() => void query.refetch()}
      >
        {query.data?.map((application) => {
          const student: ParticipantDetails = {
            form: application.studentQuestionnaireForm,
            role: 'student',
          };
          const mentor: ParticipantDetails = {
            form: application.mentorQuestionnaireForm,
            role: 'mentor',
          };
          return (
            <article className="card application-card" key={application.id}>
              <div className="application-card__columns">
                <Participant
                  {...student}
                  onDetails={() => setDetails(student)}
                />
                <Participant {...mentor} onDetails={() => setDetails(mentor)} />
                <ApplicationMatch application={application} />
              </div>
              <div className="approval__actions">
                <Button
                  variant="secondary"
                  disabled={action.isPending}
                  onClick={() => {
                    action.reset();
                    setRefuse(application.id);
                  }}
                >
                  Отклонить
                </Button>
                <Button
                  disabled={action.isPending}
                  onClick={() =>
                    action.mutate({
                      type: 'approve',
                      role: 'tutor',
                      id: application.id,
                    })
                  }
                >
                  Утвердить
                </Button>
              </div>
            </article>
          );
        })}
      </ListState>
      {action.isError && (
        <p role="alert">Не удалось утвердить заявку. {action.error.message}</p>
      )}
      {refuse && (
        <DecisionDialog
          id={refuse}
          role="tutor"
          onClose={() => setRefuse(undefined)}
        />
      )}
      {details && (
        <ParticipantDialog {...details} onClose={() => setDetails(undefined)} />
      )}
    </section>
  );
}
