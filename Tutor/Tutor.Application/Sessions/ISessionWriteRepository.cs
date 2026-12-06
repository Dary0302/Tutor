using Tutor.Domain.Mentorship;

namespace Tutor.Application.Sessions;

public interface ISessionWriteRepository : IAsyncDisposable
{
    MentoringSession Session { get; }
    Task SaveAsync(CancellationToken ct);
}
