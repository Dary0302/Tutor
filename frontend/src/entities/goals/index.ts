export {
  useGoals,
  useGoalProgress,
  useGoalStudents,
  useGoalSkills,
  useGoalAction,
  goalError,
  goalStatusLabel,
} from './queries';
export type { GoalAction } from './queries';
export type { Goal, GoalStudent, GoalSkill, GoalProgress } from '@/shared/api';
