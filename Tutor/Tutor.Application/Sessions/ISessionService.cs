using FluentResults;
using Tutor.Domain.Users;

namespace Tutor.Application.Sessions;

public interface ISessionService
{
    Task<Result<SessionDetails>> DetailsAsync(Guid actor, UserRole role, Guid id, CancellationToken ct);
    Task<Result<IReadOnlyList<SessionDto>>> ListAsync(Guid userId, UserRole role,
        SessionRangeRequest request, CancellationToken ct);
    Task<Result<IReadOnlyList<SessionParticipantDto>>> GetParticipantsAsync(Guid mentorId, CancellationToken ct);
    Task<Result<SessionDto>> CreateAsync(Guid mentorId, CreateSessionRequest request, CancellationToken ct);
    Task<Result> MoveAsync(Guid mentorId, Guid sessionId, MoveSession input, CancellationToken ct);
    Task<Result> CancelAsync(Guid mentorId, Guid sessionId, CancellationToken ct, string? comment = null);
    Task<Result> CompleteAsync(Guid mentorId, Guid sessionId, CancellationToken ct, string? comment = null);
}
