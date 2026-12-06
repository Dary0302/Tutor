using Tutor.Application.Goals;
using Tutor.Application.Questionnaires;
using Tutor.Domain.Mentorship;

namespace Tutor.Application.Mentorship;

public sealed record PairGoal(Guid PairId, Guid Id, string Title, GoalStatus Status, Guid SkillId, string Skill, int Completed, int Total);
public sealed record PairDto(Guid Id, DateTimeOffset StartedAt, Guid PartnerId, QuestionnaireFormDto? Profile,
    List<SkillProgressDto> Progress, MentoringSession? NextSession, PairStatus Status, DateTimeOffset? EndedAt,
    PairEndReason? EndReason, string? EndComment, IReadOnlyList<PairGoal>? Goals);
public sealed record MentorStatistics(int ActiveStudents, int CompletedSessions, int NewApplications, MentoringSession? NextSession);
public sealed record DialogDto(Guid PairId, PairStatus Status, Guid PartnerId, ChatMessage? LastMessage);
