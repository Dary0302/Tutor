namespace Tutor.Domain.Mentorship;

public sealed class MentorshipRequest
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public required Guid StudentId { get; set; }
    public required Guid TeacherId { get; set; }
    public required string StudentLetter { get; set; }
    public RequestStatus Status { get; set; }
    public DateTimeOffset CreatedAt { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? MentorDecisionAt { get; set; }
    public DateTimeOffset? TutorDecisionAt { get; set; }
    public string? ReasonForRefusal { get; set; }
    public string? Comment { get; set; }
    public string? Question { get; set; }
    public string? Answer { get; set; }
    public Guid? CuratorId { get; set; }
}
