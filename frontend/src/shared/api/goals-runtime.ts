import { z } from 'zod';

const goalStatuses = [
  'Active',
  'Completed',
  'Cancelled',
  'PendingReview',
] as const;
const taskStatuses = ['Pending', 'InProgress', 'Completed'] as const;
export const goalSchema = z.object({
  id: z.uuid(),
  pairId: z.uuid(),
  title: z.string(),
  description: z.string(),
  skillId: z.uuid(),
  skillName: z.string(),
  status: z.union([
    z.enum(goalStatuses),
    z
      .number()
      .int()
      .min(0)
      .max(3)
      .transform((value) => goalStatuses[value]!),
  ]),
  createdAt: z.iso.datetime({ offset: true }),
  closedAt: z.iso.datetime({ offset: true }).nullable(),
  totalTasks: z.number().int().nonnegative(),
  completedTasks: z.number().int().nonnegative(),
  tasks: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      status: z.union([
        z.enum(taskStatuses),
        z
          .number()
          .int()
          .min(0)
          .max(2)
          .transform((value) => taskStatuses[value]!),
      ]),
      completedAt: z.iso.datetime({ offset: true }).nullable(),
      position: z.number().int().nonnegative(),
    }),
  ),
});
export const goalStudentSchema = z.object({
  pairId: z.uuid(),
  studentId: z.uuid(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
});
export const goalSkillSchema = z.object({ id: z.uuid(), name: z.string() });
export const goalProgressSchema = z.array(
  z.object({
    skillId: z.uuid(),
    skillName: z.string(),
    totalTasks: z.number().int().nonnegative(),
    completedTasks: z.number().int().nonnegative(),
    percentage: z.number().min(0).max(100),
  }),
);
export const goalPageSchema = <T extends z.ZodType>(item: T) =>
  z.object({
    items: z.array(item),
    totalCount: z.number().int().nonnegative(),
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
    totalPages: z.number().int().nonnegative(),
  });
export type Goal = z.infer<typeof goalSchema>;
export type GoalStudent = z.infer<typeof goalStudentSchema>;
export type GoalSkill = z.infer<typeof goalSkillSchema>;
export type GoalProgress = z.infer<typeof goalProgressSchema>;
