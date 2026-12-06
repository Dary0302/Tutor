using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Tutor.Application.Sessions;
using Tutor.Domain.Mentorship;

namespace Tutor.Infrastructure.Repositories.Writers;

internal sealed class SessionPairWriteRepository(TutorDbContext db, IDbContextTransaction transaction,
    SessionPairContext pair) : ISessionPairWriteRepository
{
    public SessionPairContext Pair { get; } = pair;

    public Task<MentoringSession?> FindAsync(Guid id, CancellationToken ct) =>
        db.Set<MentoringSession>().FromSql($"SELECT * FROM sessions WHERE id={id} AND pair_id={Pair.Id} FOR UPDATE")
            .SingleOrDefaultAsync(ct);

    public async Task<bool> OverlapsAsync(DateTimeOffset start, DateTimeOffset end, Guid? except, CancellationToken ct)
    {
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT 1 FROM \"Users\" WHERE \"Id\" IN ({Pair.MentorId},{Pair.StudentId}) ORDER BY \"Id\" FOR UPDATE", ct);
        var pairs = db.Set<MentorshipPair>().Where(p => p.Request.TeacherId == Pair.MentorId ||
            p.Request.StudentId == Pair.StudentId);
        return await db.Set<MentoringSession>().AnyAsync(s => s.Id != except && s.Status == SessionStatus.Scheduled &&
            s.StartsAt < end && s.EndsAt > start && pairs.Any(p => p.Id == s.PairId), ct);
    }

    public void Add(MentoringSession session) => db.Add(session);

    public async Task SaveAsync(CancellationToken ct)
    {
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
    }

    public async ValueTask DisposeAsync()
    {
        try { await transaction.DisposeAsync(); }
        finally { await db.DisposeAsync(); }
    }
}
