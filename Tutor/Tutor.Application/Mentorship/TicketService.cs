using Core.Common.Errors;
using FluentResults;
using Tutor.Domain.Mentorship;

namespace Tutor.Application.Mentorship;

internal sealed class TicketService(ITicketRepository repository) : ITicketService
{
    public async Task<Result<Ticket>> CreateAsync(Guid actor, NewTicket input, CancellationToken ct)
    {
        if (input.PairId is Guid pair && !await repository.IsParticipantAsync(actor, pair, ct))
            return Result.Fail(AppError.NotFound());

        var ticket = new Ticket
        {
            AuthorId = actor, PairId = input.PairId, Category = input.Category.Trim(),
            Subject = input.Subject.Trim(), Text = input.Text.Trim()
        };
        await repository.CreateAsync(ticket, ct);
        return Result.Ok(ticket);
    }

    public Task<TicketList> ListAsync(Guid actor, bool curator, string? status, string? category, CancellationToken ct) =>
        repository.ListAsync(curator ? null : actor, status, category, ct);

    public async Task<Result<TicketDetails>> DetailsAsync(Guid actor, bool curator, Guid id, CancellationToken ct)
    {
        var details = await repository.DetailsAsync(curator ? null : actor, id, ct);
        return details == null ? Result.Fail(AppError.NotFound()) : Result.Ok(details);
    }

    public async Task<Result> ReplyAsync(Guid actor, bool curator, Guid id, ReplyTicket input, CancellationToken ct)
    {
        if (input.Status != null && !curator) return Result.Fail(AppError.Forbidden());
        if (input.Status is not (null or "New" or "InProgress" or "Resolved") ||
            input.Status == null && string.IsNullOrWhiteSpace(input.Text))
            return Result.Fail(AppError.Validation());

        await using var tx = await repository.BeginAsync(ct);
        var ticket = await repository.LockAsync(curator ? null : actor, id, ct);
        if (ticket == null) return Result.Fail(AppError.NotFound());
        if (ticket.Status == "Resolved" && !curator) return Result.Fail(AppError.Conflict());

        ticket.Status = input.Status ?? ticket.Status;
        await repository.SaveReplyAsync(new TicketReply
        {
            TicketId = id, AuthorId = actor, Text = input.Text?.Trim() ?? "", Status = input.Status
        }, ct);
        return Result.Ok();
    }
}
