using Tutor.Domain.Users;

namespace Tutor.Application.Sessions;

public interface ISessionRepository
{
    Task<SessionDetails?> DetailsAsync(Guid actor, UserRole role, Guid id, CancellationToken ct);
    Task<IReadOnlyList<SessionDto>> ListAsync(Guid userId, UserRole role, DateTimeOffset fromUtc,
        DateTimeOffset toUtc, CancellationToken ct);
    Task<IReadOnlyList<SessionParticipantDto>> GetParticipantsAsync(Guid mentorId, CancellationToken ct);
    Task<ISessionPairWriteRepository?> EditPairAsync(Guid mentorId, Guid pairId, CancellationToken ct);
    Task<ISessionWriteRepository?> EditSessionAsync(Guid mentorId, Guid sessionId, CancellationToken ct);
}
