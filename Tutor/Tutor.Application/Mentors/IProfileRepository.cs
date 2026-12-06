using Tutor.Domain.Questionnaires;

namespace Tutor.Application.Mentors;

public interface IProfileRepository
{
    Task<Dictionary<Guid, Questionnaire>> LoadAsync(Guid[] ids, CancellationToken ct);
    Task<Dictionary<Guid, int>> ActiveCountsAsync(Guid[] ids, CancellationToken ct);
    Task<List<ReviewDto>> ReviewsAsync(Guid[] ids, CancellationToken ct);
}
