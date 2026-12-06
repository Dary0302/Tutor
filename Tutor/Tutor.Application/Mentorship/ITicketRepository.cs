using Tutor.Domain.Mentorship;

namespace Tutor.Application.Mentorship;

public interface ITicketRepository
{
    Task<bool> IsParticipantAsync(Guid actor, Guid pair, CancellationToken ct);
    Task CreateAsync(Ticket ticket, CancellationToken ct);
    Task<TicketList> ListAsync(Guid? author, string? status, string? category, CancellationToken ct);
    Task<TicketDetails?> DetailsAsync(Guid? author, Guid id, CancellationToken ct);
    Task<IAsyncDisposable> BeginAsync(CancellationToken ct);
    Task<Ticket?> LockAsync(Guid? author, Guid id, CancellationToken ct);
    Task SaveReplyAsync(TicketReply reply, CancellationToken ct);
}
