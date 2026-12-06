namespace Tutor.Application.Applications;

public sealed record AppDetailDto(
    Guid Id,
    Guid StudentId,
    Guid MentorId);
