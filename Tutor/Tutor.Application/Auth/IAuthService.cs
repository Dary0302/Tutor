using FluentResults;
using Tutor.Domain.Users;

namespace Tutor.Application.Auth;

public interface IAuthService
{
    Task<Result> RegisterAsync(string email, string password, UserRole role, CancellationToken cancellationToken);
    Task<Result<AuthSession>> LoginAsync(string email, string password, CancellationToken cancellationToken);
    Task<Result<AuthSession>> RefreshAsync(Guid refreshToken, CancellationToken cancellationToken);
    Task<Result<UserProfile>> GetProfileAsync(Guid id, CancellationToken cancellationToken);
}
