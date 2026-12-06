using Tutor.Application.Questionnaires;

namespace Tutor.Application.Applications;

public enum Decision { Accept, Decline, Ask, Answer, Cancel }
public sealed record SubmitApplication(Guid MentorId, string? Letter);
public sealed record DurationRange(int Min, int Max);
public sealed record ApplicationItem(Guid Id, Guid StudentId, Guid MentorId, string Letter, DateTimeOffset CreatedAt,
    Guid? CuratorId, string? Comment, DateTimeOffset? MentorDecisionAt, DateTimeOffset? TutorDecisionAt,
    string? Question, string? Answer, string? ReasonForRefusal, bool? MentorAccepted, bool? TutorAccepted,
    string? RejectedBy, QuestionnaireFormDto? QuestionnaireForm, QuestionnaireFormDto? StudentQuestionnaireForm,
    QuestionnaireFormDto? MentorQuestionnaireForm, decimal? Compatibility, List<TimeWindowDto> CommonSlots,
    DurationRange? CommonMonths);
