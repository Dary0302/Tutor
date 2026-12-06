using Microsoft.EntityFrameworkCore;
using Tutor.Application.Mentorship;
using Tutor.Domain.Mentorship;
using Tutor.Domain.Questionnaires;

namespace Tutor.Infrastructure.Repositories;

internal sealed class PairRepository(TutorDbContext db) : IPairRepository
{
    private IQueryable<MentorshipPair> Visible(Guid actor) => db.Set<MentorshipPair>().Where(p =>
        (p.Request.StudentId == actor || p.Request.TeacherId == actor) &&
        db.Users.Any(u => u.Id == p.Request.StudentId) && db.Users.Any(u => u.Id == p.Request.TeacherId));

    public Task<List<MentorshipPair>> VisibleAsync(Guid actor, Guid? id, CancellationToken ct) =>
        Visible(actor).AsNoTracking().Include(p => p.Request)
            .Where(p => id.HasValue ? p.Id == id : p.Status == PairStatus.Active).ToListAsync(ct);

    public Task<List<PairGoal>> GoalsAsync(Guid[] ids, CancellationToken ct) =>
        db.Set<LearningGoal>().Where(g => ids.Contains(g.PairId)).Select(g => new PairGoal(g.PairId, g.Id,
            g.Title, g.Status, g.SkillId, g.Skill.Name, g.Tasks.Count(t => t.Status == GoalTaskStatus.Completed),
            g.Tasks.Count)).ToListAsync(ct);

    public Task<List<MentoringSession>> UpcomingAsync(Guid[] ids, CancellationToken ct) =>
        db.Set<MentoringSession>().AsNoTracking().Where(s => ids.Contains(s.PairId) &&
            s.Status == SessionStatus.Scheduled && s.StartsAt >= DateTimeOffset.UtcNow)
            .GroupBy(s => s.PairId).Select(g => g.OrderBy(s => s.StartsAt).First()).ToListAsync(ct);

    public async Task<MentorStatistics> StatisticsAsync(Guid actor, CancellationToken ct)
    {
        var pairs = Visible(actor);
        var sessions = db.Set<MentoringSession>().Where(s => pairs.Any(p => p.Id == s.PairId));
        return new(await pairs.CountAsync(p => p.Status == PairStatus.Active, ct),
            await sessions.CountAsync(s => s.Status == SessionStatus.Completed, ct),
            await db.Requests.CountAsync(r => r.TeacherId == actor && r.Status == RequestStatus.Pending, ct),
            await sessions.Where(s => s.Status == SessionStatus.Scheduled && s.StartsAt >= DateTimeOffset.UtcNow)
                .OrderBy(s => s.StartsAt).FirstOrDefaultAsync(ct));
    }

    public async Task<IAsyncDisposable> BeginAsync(CancellationToken ct) => await db.Database.BeginTransactionAsync(ct);

    public Task<MentorshipPair?> LockAsync(Guid id, Guid actor, CancellationToken ct)
    {
        var visible = Visible(actor);
        return db.Set<MentorshipPair>().FromSql($"SELECT * FROM pairs WHERE id={id} FOR UPDATE")
            .Include(p => p.Request).SingleOrDefaultAsync(p => visible.Any(v => v.Id == p.Id), ct);
    }

    public async Task EndAsync(MentorshipPair pair, CancellationToken ct)
    {
        var reason = pair.Request.StudentId == pair.EndedByUserId
            ? SessionCancellationReason.StudentRequest : SessionCancellationReason.TeacherRequest;
        await db.Set<MentoringSession>().Where(s => s.PairId == pair.Id && s.Status == SessionStatus.Scheduled && s.EndsAt > pair.EndedAt)
            .ExecuteUpdateAsync(set => set.SetProperty(s => s.Status, SessionStatus.Cancelled)
                .SetProperty(s => s.CancelledAt, pair.EndedAt).SetProperty(s => s.CancellationReason, reason), ct);
        await SaveAsync(ct);
    }

    public Task<bool> ReviewedAsync(Guid id, CancellationToken ct) => db.Set<Review>().AnyAsync(r => r.PairId == id, ct);

    public async Task<bool> SaveReviewAsync(Guid teacher, Review review, CancellationToken ct)
    {
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT 1 FROM \"Users\" WHERE \"Id\"={teacher} FOR UPDATE", ct);
        db.Add(review);
        await db.SaveChangesAsync(ct);
        var score = await db.Set<Review>().Where(r => db.Set<MentorshipPair>()
            .Any(p => p.Id == r.PairId && p.Request.TeacherId == teacher))
            .AverageAsync(r => (r.Communication + r.Punctuality + r.Usefulness) / 3m, ct);
        var updated = await db.Set<TeacherInfo>().Where(t => db.Set<Questionnaire>()
            .Any(q => q.Id == t.TeacherQuestionnaireId && q.UserId == teacher))
            .ExecuteUpdateAsync(set => set.SetProperty(t => t.Rating, Math.Round(score, 2)), ct);
        if (updated != 1) return false;
        await db.Database.CommitTransactionAsync(ct);
        return true;
    }

    public Task<List<DialogDto>> DialogsAsync(Guid actor, CancellationToken ct) =>
        Visible(actor).OrderByDescending(p => p.StartedAt).Select(p => new DialogDto(p.Id, p.Status,
            p.Request.StudentId == actor ? p.Request.TeacherId : p.Request.StudentId,
            db.Set<ChatMessage>().Where(m => m.PairId == p.Id).OrderByDescending(m => m.CreatedAt)
                .ThenByDescending(m => m.Id).FirstOrDefault())).ToListAsync(ct);

    public async Task<List<ChatMessage>?> MessagesAsync(Guid actor, Guid id, int offset, int limit, CancellationToken ct)
    {
        if (!await Visible(actor).AnyAsync(p => p.Id == id, ct)) return null;
        return await db.Set<ChatMessage>().Where(m => m.PairId == id).OrderByDescending(m => m.CreatedAt)
            .ThenByDescending(m => m.Id).Skip(offset).Take(limit).ToListAsync(ct);
    }

    public Task SendAsync(ChatMessage message, CancellationToken ct)
    {
        db.Add(message);
        return SaveAsync(ct);
    }

    private async Task SaveAsync(CancellationToken ct)
    {
        await db.SaveChangesAsync(ct);
        await db.Database.CommitTransactionAsync(ct);
    }
}
