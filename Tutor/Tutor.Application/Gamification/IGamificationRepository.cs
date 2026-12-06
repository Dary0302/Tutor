using Tutor.Domain.Users;

namespace Tutor.Application.Gamification;

public interface IGamificationRepository
{
    Task<IReadOnlyList<LeaderboardScore>> GetLeadersAsync(UserRole role, int limit, GamificationOptions options,
        CancellationToken ct);
    Task<GamificationProgress?> GetProgressAsync(Guid userId, UserRole role, GamificationOptions options,
        CancellationToken ct);
}
