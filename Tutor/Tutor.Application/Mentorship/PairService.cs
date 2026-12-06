using Core.Common.Errors;
using FluentResults;
using Tutor.Application.Goals;
using Tutor.Application.Mentors;
using Tutor.Domain.Mentorship;

namespace Tutor.Application.Mentorship;

internal sealed class PairService(IPairRepository repository, IParticipantProfileService profiles) : IPairService
{
    public Task<MentorStatistics> StatisticsAsync(Guid actor, CancellationToken ct) => repository.StatisticsAsync(actor, ct);

    public async Task<List<PairDto>> ReadAsync(Guid actor, Guid? id, CancellationToken ct)
    {
        var pairs = await repository.VisibleAsync(actor, id, ct);
        if (pairs.Count == 0) return [];
        Guid Partner(MentorshipPair p) => p.Request.StudentId == actor ? p.Request.TeacherId : p.Request.StudentId;
        var ids = pairs.Select(p => p.Id).ToArray();
        var forms = await profiles.LoadAsync(pairs.Select(Partner).Distinct().ToArray(), ct);
        var goals = (await repository.GoalsAsync(ids, ct)).ToLookup(g => g.PairId);
        var next = (await repository.UpcomingAsync(ids, ct)).ToDictionary(s => s.PairId);
        return pairs.Select(p => new PairDto(p.Id, p.StartedAt, Partner(p), profiles.Form(forms.GetValueOrDefault(Partner(p))),
            Progress(goals[p.Id]), next.GetValueOrDefault(p.Id), p.Status, p.EndedAt, p.EndReason, p.EndComment,
            id.HasValue ? goals[p.Id].ToList() : null)).ToList();
    }

    private static List<SkillProgressDto> Progress(IEnumerable<PairGoal> goals) =>
        goals.Where(g => g.Status != GoalStatus.Cancelled).GroupBy(g => new { g.SkillId, g.Skill })
            .OrderBy(g => g.Key.Skill).Select(g => new SkillProgressDto
            {
                SkillId = g.Key.SkillId, SkillName = g.Key.Skill,
                TotalTasks = g.Sum(x => x.Total), CompletedTasks = g.Sum(x => x.Completed)
            }).ToList();

    public async Task<Result> EndAsync(Guid actor, Guid id, PairEndReason reason, string? comment, CancellationToken ct)
    {
        if (!Enum.IsDefined(reason)) return Result.Fail(AppError.Validation());
        await using var tx = await repository.BeginAsync(ct);
        var pair = await repository.LockAsync(id, actor, ct);
        if (pair == null) return Result.Fail(AppError.NotFound());
        if (pair.Status != PairStatus.Active) return Result.Fail(AppError.Conflict());
        pair.EndedAt = DateTimeOffset.UtcNow;
        pair.EndedByUserId = actor;
        pair.EndReason = reason;
        pair.EndComment = comment;
        pair.Status = reason == PairEndReason.GoalsAchieved ? PairStatus.Completed : PairStatus.Terminated;
        await repository.EndAsync(pair, ct);
        return Result.Ok();
    }

    public async Task<Result> ReviewAsync(Guid actor, Review review, CancellationToken ct)
    {
        await using var tx = await repository.BeginAsync(ct);
        var pair = await repository.LockAsync(review.PairId, actor, ct);
        if (pair == null || pair.Request.StudentId != actor) return Result.Fail(AppError.NotFound());
        if (pair.Status == PairStatus.Active || await repository.ReviewedAsync(pair.Id, ct))
            return Result.Fail(AppError.Conflict());
        if (!await repository.SaveReviewAsync(pair.Request.TeacherId, review, ct))
            return Result.Fail(AppError.Conflict());
        return Result.Ok();
    }
}
