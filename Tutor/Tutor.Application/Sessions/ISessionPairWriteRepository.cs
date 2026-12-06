using Tutor.Domain.Mentorship;

namespace Tutor.Application.Sessions;

public interface ISessionPairWriteRepository : IAsyncDisposable
{
    SessionPairContext Pair { get; }
    Task<bool> OverlapsAsync(DateTimeOffset start, DateTimeOffset end, Guid? except, CancellationToken ct);
    Task<MentoringSession?> FindAsync(Guid id, CancellationToken ct);
    void Add(MentoringSession session);
    Task SaveAsync(CancellationToken ct);
}
