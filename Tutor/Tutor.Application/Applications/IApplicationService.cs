using FluentResults;
using Tutor.Domain.Users;

namespace Tutor.Application.Applications;

public interface IApplicationService
{
    Task<Result<AppDetailDto>> CreateAsync(Guid student, SubmitApplication input, CancellationToken ct);
    Task<Result> DecideAsync(Guid id, Guid actor, UserRole role, Decision decision, string? text, CancellationToken ct);
    Task<List<ApplicationItem>> ListAsync(Guid actor, UserRole role, bool history, CancellationToken ct);
}
