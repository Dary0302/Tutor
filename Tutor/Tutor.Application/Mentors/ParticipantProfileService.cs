using AutoMapper;
using Tutor.Application.Questionnaires;
using Tutor.Domain.Questionnaires;

namespace Tutor.Application.Mentors;

internal sealed class ParticipantProfileService(
    IProfileRepository repository,
    IMentorCompatibilityService compatibility,
    IMapper mapper) : IParticipantProfileService
{
    public Task<Dictionary<Guid, Questionnaire>> LoadAsync(Guid[] ids, CancellationToken ct) =>
        repository.LoadAsync(ids, ct);

    public QuestionnaireFormDto? Form(Questionnaire? form) => mapper.Map<QuestionnaireFormDto?>(form);

    public Func<Questionnaire, MentorMatch> Matcher(Questionnaire? student) =>
        compatibility.CreateProjection(mapper.Map<MentorPreferences?>(student)).Compile(preferInterpretation: true);

    public async Task<List<MentorProfileDto>> MentorsAsync(Guid viewer, Guid[] ids, CancellationToken ct)
    {
        var forms = await repository.LoadAsync([.. ids, viewer], ct);
        var match = Matcher(forms.GetValueOrDefault(viewer));
        var counts = await repository.ActiveCountsAsync(ids, ct);
        var reviews = (await repository.ReviewsAsync(ids, ct)).ToLookup(x => x.MentorId);
        var result = new List<MentorProfileDto>();
        foreach (var id in ids)
        {
            if (!forms.TryGetValue(id, out var mentor) || mentor.TeacherInfo is not { } teacher) continue;
            var form = Form(mentor)!;
            result.Add(new MentorProfileDto
            {
                UserId = id, FirstName = form.FirstName, LastName = form.LastName, City = form.City,
                Education = form.Education, Goals = form.Goals, Skills = form.Skills, TeacherInfo = form.TeacherInfo,
                MonthsNumberMin = form.MonthsNumberMin, MonthsNumberMax = form.MonthsNumberMax,
                CommunicationFormat = form.CommunicationFormat, HoursNumberWeek = form.HoursNumberWeek,
                Availability = form.Availability, Rating = teacher.Rating, Reviews = reviews[id].ToList(),
                AvailablePlaces = Math.Max(0, teacher.MaxStudents - counts.GetValueOrDefault(id)),
                Compatibility = match(mentor).Compatibility
            });
        }
        return result;
    }
}
