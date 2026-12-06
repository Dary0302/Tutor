using Tutor.Domain.Mentorship;
using Tutor.Domain.Users;

namespace Tutor.Application.Applications;

public interface IRequestRepository
{
    Task<IAsyncDisposable> BeginAsync(CancellationToken ct);
    Task<MentorshipRequest?> LockAsync(Guid id, CancellationToken ct);
    Task<bool> HasSpaceAsync(Guid teacher, Guid student, CancellationToken ct);
    Task<bool> CanApplyAsync(Guid student, Guid teacher, CancellationToken ct);
    Task<List<MentorshipRequest>> ListAsync(Guid actor, UserRole role, bool history, CancellationToken ct);
    Task SaveAsync(MentorshipRequest request, CancellationToken ct);
}
