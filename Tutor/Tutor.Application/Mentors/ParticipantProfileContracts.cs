using Tutor.Application.Questionnaires;

namespace Tutor.Application.Mentors;

public sealed record ReviewDto(Guid MentorId, string? Author, int Usefulness, int Communication,
    int Punctuality, string? Comment, DateTimeOffset CreatedAt);

public sealed class MentorProfileDto : QuestionnaireFormDto
{
    public Guid UserId { get; init; }
    public string? About => TeacherInfo!.About;
    public string Position => TeacherInfo!.Position;
    public string PlaceOfWork => TeacherInfo!.PlaceOfWork;
    public int YearsExperience => TeacherInfo!.YearsExperience;
    public decimal HoursPerWeek => HoursNumberWeek;
    public int AvailablePlaces { get; init; }
    public decimal? Compatibility { get; init; }
    public decimal? Rating { get; init; }
    public required IReadOnlyList<ReviewDto> Reviews { get; init; }
    public int ReviewCount => Reviews.Count;
}
