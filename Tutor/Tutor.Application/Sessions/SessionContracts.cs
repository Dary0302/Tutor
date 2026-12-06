using System.Text.Json.Serialization;
using Tutor.Domain.Mentorship;

namespace Tutor.Application.Sessions;

public sealed class SessionRangeRequest
{
    public DateTimeOffset From { get; init; }
    public DateTimeOffset To { get; init; }
}

public sealed class CreateSessionRequest
{
    public Guid PairId { get; init; }
    public DateTimeOffset StartsAt { get; init; }
    public DateTimeOffset EndsAt { get; init; }
    public required string Agenda { get; init; }
}

public record SessionMembers(Guid StudentId, Guid TeacherId);
public record SessionDetails(Guid Id, Guid PairId, DateTimeOffset StartsAt, DateTimeOffset EndsAt, string Agenda,
    SessionStatus Status, DateTimeOffset? CancelledAt, SessionCancellationReason? CancellationReason,
    string? Comment, SessionMembers Participants);

public record MoveSession(Guid PairId, DateTimeOffset StartsAt, DateTimeOffset EndsAt);
public record SessionNote(string? Comment);

public sealed class CompleteSessionRequest
{
    public Guid SessionId { get; init; }
}

public sealed record SessionDto(Guid Id, Guid PairId, DateTimeOffset StartsAt, DateTimeOffset EndsAt,
    string Agenda, [property: JsonConverter(typeof(JsonStringEnumConverter<SessionStatus>))] SessionStatus Status,
    string? PartnerName);

public sealed record SessionParticipantDto(Guid PairId, Guid StudentId, string? FirstName, string? LastName);

public sealed record SessionPairContext(Guid Id, Guid MentorId, Guid StudentId, PairStatus Status,
    string? StudentName);
