using System.ComponentModel.DataAnnotations;
using Tutor.Domain.Mentorship;

namespace Tutor.Application.Mentorship;

public sealed record NewTicket(Guid? PairId, [Required, MaxLength(100)] string Category,
    [Required, MaxLength(255)] string Subject, [Required, MaxLength(4000)] string Text);
public sealed record ReplyTicket([MaxLength(4000)] string? Text, string? Status);
public sealed record TicketCount(string Status, int Count);
public sealed record TicketList(List<TicketCount> Counts, List<Ticket> Items);
public sealed record TicketDetails(Ticket Ticket, List<TicketReply> History);
