using FluentResults;
using Tutor.Domain.Mentorship;

namespace Tutor.Application.Mentorship;

public interface IChatService
{
    Task<List<DialogDto>> DialogsAsync(Guid actor, CancellationToken ct);
    Task<Result<List<ChatMessage>>> HistoryAsync(Guid actor, Guid pair, int offset, int limit, CancellationToken ct);
    Task<Result<ChatMessage>> SendAsync(Guid actor, Guid id, string text, CancellationToken ct);
}
