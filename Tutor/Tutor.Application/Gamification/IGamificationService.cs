using FluentResults;
using Tutor.Domain.Users;

namespace Tutor.Application.Gamification;

public interface IGamificationService
{
    Task<Result<IReadOnlyList<LeaderboardEntryDto>>> GetLeaderboardAsync(UserRole role,
        LeaderboardRequest request, CancellationToken ct);
    Task<Result<GamificationProfileDto>> GetProfileAsync(Guid userId, UserRole role, CancellationToken ct);
}
