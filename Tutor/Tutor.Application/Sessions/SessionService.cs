using Core.Common.Errors;
using FluentResults;
using Tutor.Domain.Mentorship;
using Tutor.Domain.Users;

namespace Tutor.Application.Sessions;

internal sealed class SessionService(ISessionRepository repository, TimeProvider timeProvider) : ISessionService
{
    public async Task<Result<SessionDetails>> DetailsAsync(Guid actor, UserRole role, Guid id, CancellationToken ct)
    {
        var session = await repository.DetailsAsync(actor, role, id, ct);
        return session == null ? Result.Fail(AppError.NotFound()) : Result.Ok(session);
    }

    public async Task<Result<IReadOnlyList<SessionDto>>> ListAsync(Guid userId, UserRole role,
        SessionRangeRequest request, CancellationToken ct)
    {
        if (role is not (UserRole.Mentor or UserRole.Student))
            return Result.Fail(AppError.Forbidden());
        if (request.From == default || request.To == default || request.From >= request.To)
            return Result.Fail(new FieldValidationError(new() { ["to"] = ["Конец диапазона должен быть позже его начала."] }));

        var sessions = await repository.ListAsync(userId, role, request.From.ToUniversalTime(),
            request.To.ToUniversalTime(), ct);
        return Result.Ok(sessions);
    }

    public async Task<Result<IReadOnlyList<SessionParticipantDto>>> GetParticipantsAsync(Guid mentorId, CancellationToken ct) =>
        Result.Ok(await repository.GetParticipantsAsync(mentorId, ct));

    public async Task<Result<SessionDto>> CreateAsync(Guid mentorId, CreateSessionRequest request, CancellationToken ct)
    {
        var now = timeProvider.GetUtcNow();
        if (request.StartsAt.ToUniversalTime() <= now)
            return Result.Fail(new FieldValidationError(new() { ["startsAt"] = ["Сессия должна начинаться в будущем."] }));
        if (request.EndsAt.ToUniversalTime() <= request.StartsAt.ToUniversalTime())
            return Result.Fail(new FieldValidationError(new() { ["endsAt"] = ["Время окончания должно быть позже времени начала."] }));
        if (string.IsNullOrWhiteSpace(request.Agenda) || request.Agenda.Trim().Length > 255)
            return Result.Fail(new FieldValidationError(new() { ["agenda"] = ["Тема обязательна и не должна превышать 255 символов."] }));

        await using var edit = await repository.EditPairAsync(mentorId, request.PairId, ct);
        if (edit is null)
            return Result.Fail(AppError.NotFound("Активная пара наставничества не найдена."));
        if (edit.Pair.Status != PairStatus.Active)
            return Result.Fail(AppError.Conflict("Создавать сессии можно только в активной паре наставничества."));

        var session = new MentoringSession
        {
            PairId = edit.Pair.Id,
            StartsAt = request.StartsAt.ToUniversalTime(),
            EndsAt = request.EndsAt.ToUniversalTime(),
            Agenda = request.Agenda.Trim(),
            Status = SessionStatus.Scheduled
        };
        if (await edit.OverlapsAsync(session.StartsAt, session.EndsAt, null, ct))
            return Result.Fail(AppError.Conflict("Участник уже занят в это время."));
        edit.Add(session);
        await edit.SaveAsync(ct);
        return Result.Ok(new SessionDto(session.Id, session.PairId, session.StartsAt, session.EndsAt,
            session.Agenda, session.Status, edit.Pair.StudentName));
    }

    public async Task<Result> MoveAsync(Guid mentorId, Guid sessionId, MoveSession input, CancellationToken ct)
    {
        var start = input.StartsAt.ToUniversalTime();
        var end = input.EndsAt.ToUniversalTime();
        if (start <= timeProvider.GetUtcNow() || end <= start) return Result.Fail(AppError.Validation());
        await using var edit = await repository.EditPairAsync(mentorId, input.PairId, ct);
        if (edit == null || await edit.FindAsync(sessionId, ct) is not { } session)
            return Result.Fail(AppError.NotFound());
        if (edit.Pair.Status != PairStatus.Active || session.Status != SessionStatus.Scheduled ||
            session.StartsAt <= timeProvider.GetUtcNow() || await edit.OverlapsAsync(start, end, sessionId, ct))
            return Result.Fail(AppError.Conflict("Встречу нельзя перенести на выбранное время."));
        session.StartsAt = start;
        session.EndsAt = end;
        await edit.SaveAsync(ct);
        return Result.Ok();
    }

    public async Task<Result> CancelAsync(Guid mentorId, Guid sessionId, CancellationToken ct, string? comment = null)
    {
        await using var edit = await repository.EditSessionAsync(mentorId, sessionId, ct);
        if (edit is null)
            return Result.Fail(AppError.NotFound("Сессия не найдена."));

        var session = edit.Session;
        if (session.Status != SessionStatus.Scheduled || session.StartsAt <= timeProvider.GetUtcNow())
            return Result.Fail(AppError.Conflict("Отменить можно только будущую запланированную сессию."));

        var cancelledAt = timeProvider.GetUtcNow();
        if (comment?.Length > 2000) return Result.Fail(AppError.Validation());
        session.Comment = comment?.Trim();
        session.Status = SessionStatus.Cancelled;
        session.CancelledAt = cancelledAt;
        session.CancellationReason = SessionCancellationReason.TeacherRequest;
        await edit.SaveAsync(ct);
        return Result.Ok();
    }

    public async Task<Result> CompleteAsync(Guid mentorId, Guid sessionId, CancellationToken ct, string? comment = null)
    {
        await using var edit = await repository.EditSessionAsync(mentorId, sessionId, ct);
        if (edit is null)
            return Result.Fail(AppError.NotFound("Сессия не найдена."));

        var session = edit.Session;
        if (session.Status == SessionStatus.Completed)
            return Result.Ok();
        if (session.Status != SessionStatus.Scheduled || session.EndsAt > timeProvider.GetUtcNow())
            return Result.Fail(AppError.Conflict("Отметить проведённой можно только запланированную сессию после её окончания."));

        if (comment?.Length > 2000) return Result.Fail(AppError.Validation());
        session.Comment = comment?.Trim();
        session.Status = SessionStatus.Completed;
        await edit.SaveAsync(ct);
        return Result.Ok();
    }
}
