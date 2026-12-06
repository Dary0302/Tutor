namespace Tutor.Domain.Mentorship;

public sealed class Review
{
    public Guid PairId { get; init; }
    public int Usefulness { get; init; }
    public int Communication { get; init; }
    public int Punctuality { get; init; }
    public string? Comment { get; init; }
    public DateTimeOffset CreatedAt { get; init; } = DateTimeOffset.UtcNow;
}

public sealed class ChatMessage
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid PairId { get; init; }
    public Guid AuthorId { get; init; }
    public required string Text { get; init; }
    public DateTimeOffset CreatedAt { get; init; } = DateTimeOffset.UtcNow;
}

public sealed class Ticket
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid AuthorId { get; init; }
    public Guid? PairId { get; init; }
    public required string Category { get; init; }
    public required string Subject { get; init; }
    public required string Text { get; init; }
    public string Status { get; set; } = "New";
    public DateTimeOffset CreatedAt { get; init; } = DateTimeOffset.UtcNow;
}

public sealed class TicketReply
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid TicketId { get; init; }
    public Guid AuthorId { get; init; }
    public required string Text { get; init; }
    public string? Status { get; init; }
    public DateTimeOffset CreatedAt { get; init; } = DateTimeOffset.UtcNow;
}
