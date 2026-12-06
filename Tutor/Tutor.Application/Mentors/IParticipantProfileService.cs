using Tutor.Application.Questionnaires;
using Tutor.Domain.Questionnaires;

namespace Tutor.Application.Mentors;

public interface IParticipantProfileService
{
    Task<Dictionary<Guid, Questionnaire>> LoadAsync(Guid[] ids, CancellationToken ct);
    QuestionnaireFormDto? Form(Questionnaire? form);
    Func<Questionnaire, MentorMatch> Matcher(Questionnaire? student);
    Task<List<MentorProfileDto>> MentorsAsync(Guid viewer, Guid[] ids, CancellationToken ct);
}
