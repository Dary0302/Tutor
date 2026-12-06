using Core.Common.Errors;
using FluentResults;
using Tutor.Application.Mentors;
using Tutor.Application.Questionnaires;
using Tutor.Domain.Mentorship;
using Tutor.Domain.Users;

namespace Tutor.Application.Applications;

internal sealed class ApplicationService(
    IRequestRepository repository,
    IParticipantProfileService profiles) : IApplicationService
{
    public async Task<Result<AppDetailDto>> CreateAsync(Guid student, SubmitApplication input, CancellationToken ct)
    {
        if (input.Letter?.Length > 255 || student == input.MentorId || input.MentorId == Guid.Empty)
            return Result.Fail(AppError.Validation());
        await using var tx = await repository.BeginAsync(ct);
        if (!await repository.HasSpaceAsync(input.MentorId, student, ct) ||
            !await repository.CanApplyAsync(student, input.MentorId, ct))
            return Result.Fail(AppError.Conflict("Проверьте анкету, наличие заявки и свободных мест."));
        var request = new MentorshipRequest { StudentId = student, TeacherId = input.MentorId,
            StudentLetter = input.Letter?.Trim() ?? "" };
        await repository.SaveAsync(request, ct);
        return Result.Ok(new AppDetailDto(request.Id, student, request.TeacherId));
    }

    public async Task<Result> DecideAsync(Guid id, Guid actor, UserRole role, Decision decision, string? text, CancellationToken ct)
    {
        if (text?.Length > 255 || (decision is Decision.Decline or Decision.Ask or Decision.Answer && string.IsNullOrWhiteSpace(text)))
            return Result.Fail(AppError.Validation());
        await using var tx = await repository.BeginAsync(ct);
        var request = await repository.LockAsync(id, ct);
        if (request == null || role == UserRole.Student && request.StudentId != actor ||
            role == UserRole.Mentor && request.TeacherId != actor) return Result.Fail(AppError.NotFound());
        if (request.Status is not (RequestStatus.Pending or RequestStatus.AwaitingCurator))
            return Result.Fail(AppError.Conflict("Заявка закрыта."));
        switch (role, decision, request.Status)
        {
            case (UserRole.Student, Decision.Cancel, _):
                request.Status = RequestStatus.Cancelled;
                break;
            case (UserRole.Student, Decision.Answer, RequestStatus.Pending) when request.Question != null && request.Answer == null:
                request.Answer = text;
                break;
            case (UserRole.Mentor, Decision.Ask, RequestStatus.Pending):
                request.Question = text;
                request.Answer = null;
                break;
            case (UserRole.Mentor, Decision.Accept or Decision.Decline, RequestStatus.Pending):
                request.Status = decision == Decision.Accept ? RequestStatus.AwaitingCurator : RequestStatus.Declined;
                request.MentorDecisionAt = DateTimeOffset.UtcNow;
                break;
            case (UserRole.Tutor, Decision.Accept or Decision.Decline, RequestStatus.AwaitingCurator):
                if (decision == Decision.Accept && !await repository.HasSpaceAsync(request.TeacherId, request.StudentId, ct))
                    return Result.Fail(AppError.Conflict("Пара уже существует, участник недоступен или нет мест."));
                request.Status = decision == Decision.Accept ? RequestStatus.Accepted : RequestStatus.DeclinedByCurator;
                request.CuratorId = actor;
                request.TutorDecisionAt = DateTimeOffset.UtcNow;
                request.Comment = text;
                break;
            default: return Result.Fail(AppError.Conflict("Недопустимый этап согласования."));
        }
        if (decision == Decision.Decline) request.ReasonForRefusal = text;
        await repository.SaveAsync(request, ct);
        return Result.Ok();
    }

    public async Task<List<ApplicationItem>> ListAsync(Guid actor, UserRole role, bool history, CancellationToken ct)
    {
        var requests = await repository.ListAsync(actor, role, history, ct);
        if (requests.Count == 0) return [];
        var ids = requests.SelectMany(r => new[] { r.StudentId, r.TeacherId }).Distinct().ToArray();
        var people = await profiles.LoadAsync(ids, ct);
        var forms = people.ToDictionary(p => p.Key, p => profiles.Form(p.Value));
        var matchers = requests.Select(r => r.StudentId).Distinct()
            .ToDictionary(id => id, id => profiles.Matcher(people.GetValueOrDefault(id)));
        return requests.Select(r =>
        {
            var student = forms.GetValueOrDefault(r.StudentId);
            var mentor = forms.GetValueOrDefault(r.TeacherId);
            var score = people.TryGetValue(r.TeacherId, out var teacher) ? matchers[r.StudentId](teacher).Compatibility : null;
            return Describe(r, role, student, mentor, score);
        }).ToList();
    }

    private static ApplicationItem Describe(MentorshipRequest r, UserRole role, QuestionnaireFormDto? student,
        QuestionnaireFormDto? mentor, decimal? score)
    {
        var slots = (from x in student?.Availability ?? []
                     from y in mentor?.Availability ?? []
                     where x.DayOfWeek == y.DayOfWeek && x.StartTime < y.EndTime && y.StartTime < x.EndTime
                     select new TimeWindowDto { DayOfWeek = x.DayOfWeek, StartTime = x.StartTime > y.StartTime ? x.StartTime : y.StartTime,
                         EndTime = x.EndTime < y.EndTime ? x.EndTime : y.EndTime }).ToList();
        var min = Math.Max(student?.MonthsNumberMin ?? 0, mentor?.MonthsNumberMin ?? 0);
        var max = Math.Min(student?.MonthsNumberMax ?? 0, mentor?.MonthsNumberMax ?? 0);
        bool? mentorAccepted = r.Status == RequestStatus.Pending ? null : r.Status != RequestStatus.Declined;
        bool? tutorAccepted = r.Status switch { RequestStatus.Accepted => true, RequestStatus.DeclinedByCurator => false, _ => null };
        return new(r.Id, r.StudentId, r.TeacherId, r.StudentLetter, r.CreatedAt, r.CuratorId, r.Comment,
            r.MentorDecisionAt, r.TutorDecisionAt, r.Question, r.Answer, r.ReasonForRefusal, mentorAccepted, tutorAccepted,
            mentorAccepted == false ? "Mentor" : tutorAccepted == false ? "Tutor" : null,
            role == UserRole.Student ? mentor : role == UserRole.Mentor ? student : null,
            role == UserRole.Tutor ? student : null, role == UserRole.Tutor ? mentor : null,
            score, slots, min <= max && min > 0 ? new(min, max) : null);
    }
}
