import { Navigate } from 'react-router';
import { useSession } from '@/entities/session';
import { GoalsPage } from '@/features/goals';
export function GoalsRoute() {
  const session = useSession();
  if (!session.data) return <Navigate to="/login" replace />;
  if (session.data.role > 1)
    return (
      <section>
        <h1>Доступ запрещён</h1>
      </section>
    );
  return (
    <GoalsPage
      api={session.service.api}
      userId={session.data.id}
      mentor={session.data.role === 1}
    />
  );
}
