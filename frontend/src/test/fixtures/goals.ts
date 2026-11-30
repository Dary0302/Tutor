import type { Goal, GoalStudent } from '@/shared/api';
import { profiles } from './api';

export const goalPairId = '77777777-7777-4777-8777-777777777777';
export const goalSkillId = '88888888-8888-4888-8888-888888888888';
export const goalStudent: GoalStudent = {
  pairId: goalPairId,
  studentId: profiles[0]!.id,
  firstName: 'Анна',
  lastName: 'Иванова',
};
export const goalFixture: Goal = {
  id: '99999999-9999-4999-8999-999999999999',
  pairId: goalPairId,
  title: 'Сверстать дашборд',
  description: '',
  skillId: goalSkillId,
  skillName: 'HTML',
  status: 'Active',
  createdAt: '2026-11-23T10:00:00+00:00',
  closedAt: null,
  totalTasks: 2,
  completedTasks: 1,
  tasks: [
    {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001',
      name: 'Создать структуру проекта',
      status: 'Completed',
      completedAt: '2026-11-23T10:30:00+00:00',
      position: 0,
    },
    {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-000000000002',
      name: 'Добавить форму фильтрации',
      status: 'Pending',
      completedAt: null,
      position: 1,
    },
  ],
};
