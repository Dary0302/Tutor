using FluentResults;
using Tutor.Domain.Mentorship;

namespace Tutor.Application.Mentorship;

public interface IPairService
{
    Task<MentorStatistics> StatisticsAsync(Guid actor, CancellationToken ct);
    Task<List<PairDto>> ReadAsync(Guid actor, Guid? id, CancellationToken ct);
    Task<Result> EndAsync(Guid actor, Guid id, PairEndReason reason, string? comment, CancellationToken ct);
    Task<Result> ReviewAsync(Guid actor, Review review, CancellationToken ct);
}
