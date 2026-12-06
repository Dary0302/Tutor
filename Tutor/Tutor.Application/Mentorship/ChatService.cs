using Core.Common.Errors;
using FluentResults;
using Tutor.Domain.Mentorship;

namespace Tutor.Application.Mentorship;

internal sealed class ChatService(IPairRepository repository) : IChatService
{
    public Task<List<DialogDto>> DialogsAsync(Guid actor, CancellationToken ct) => repository.DialogsAsync(actor, ct);

    public async Task<Result<List<ChatMessage>>> HistoryAsync(Guid actor, Guid pair, int offset, int limit, CancellationToken ct)
    {
        var messages = await repository.MessagesAsync(actor, pair, offset, limit, ct);
        return messages == null ? Result.Fail(AppError.NotFound()) : Result.Ok(messages);
    }

    public async Task<Result<ChatMessage>> SendAsync(Guid actor, Guid id, string text, CancellationToken ct)
    {
        await using var tx = await repository.BeginAsync(ct);
        var pair = await repository.LockAsync(id, actor, ct);
        if (pair == null) return Result.Fail(AppError.NotFound());
        if (pair.Status != PairStatus.Active) return Result.Fail(AppError.Conflict());
        var message = new ChatMessage { AuthorId = actor, PairId = id, Text = text.Trim() };
        await repository.SendAsync(message, ct);
        return Result.Ok(message);
    }
}
