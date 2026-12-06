using FluentResults;
using Tutor.Domain.Mentorship;

namespace Tutor.Application.Mentorship;

public interface ITicketService
{
    Task<Result<Ticket>> CreateAsync(Guid actor, NewTicket input, CancellationToken ct);
    Task<TicketList> ListAsync(Guid actor, bool curator, string? status, string? category, CancellationToken ct);
    Task<Result<TicketDetails>> DetailsAsync(Guid actor, bool curator, Guid id, CancellationToken ct);
    Task<Result> ReplyAsync(Guid actor, bool curator, Guid id, ReplyTicket input, CancellationToken ct);
}
