using Microsoft.EntityFrameworkCore;
using Tutor.Application.Applications;
using Tutor.Domain.Mentorship;
using Tutor.Domain.Questionnaires;
using Tutor.Domain.Users;

namespace Tutor.Infrastructure.Repositories;

internal sealed class RequestRepository(TutorDbContext db) : IRequestRepository
{
    public async Task<IAsyncDisposable> BeginAsync(CancellationToken ct) => await db.Database.BeginTransactionAsync(ct);

    public Task<MentorshipRequest?> LockAsync(Guid id, CancellationToken ct) =>
        db.Requests.FromSql($"SELECT * FROM requests_for_mentorship WHERE id={id} FOR UPDATE").SingleOrDefaultAsync(ct);

    public async Task<bool> HasSpaceAsync(Guid teacher, Guid student, CancellationToken ct)
    {
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT 1 FROM \"Users\" WHERE \"Id\"={teacher} FOR UPDATE", ct);
        var max = await db.Set<Questionnaire>().Where(q => q.UserId == teacher && q.TeacherInfo != null &&
            db.Users.Any(u => u.Id == teacher && u.Role == UserRole.Mentor) &&
            db.Users.Any(u => u.Id == student && u.Role == UserRole.Student))
            .Select(q => q.TeacherInfo!.MaxStudents).SingleOrDefaultAsync(ct);
        var active = db.Set<MentorshipPair>().Where(p => p.Status == PairStatus.Active && p.Request.TeacherId == teacher);
        return max > await active.CountAsync(ct) && !await active.AnyAsync(p => p.Request.StudentId == student, ct);
    }

    public async Task<bool> CanApplyAsync(Guid student, Guid teacher, CancellationToken ct) =>
        await db.Set<Questionnaire>().AnyAsync(q => q.UserId == student, ct) &&
        !await db.Requests.AnyAsync(r => r.StudentId == student && r.TeacherId == teacher &&
            (r.Status == RequestStatus.Pending || r.Status == RequestStatus.AwaitingCurator), ct);

    public Task<List<MentorshipRequest>> ListAsync(Guid actor, UserRole role, bool history, CancellationToken ct)
    {
        var requests = db.Requests.AsNoTracking().Where(r => r.Status != RequestStatus.Cancelled);
        var visible = role switch
        {
            UserRole.Student => requests.Where(r => r.StudentId == actor),
            UserRole.Mentor => requests.Where(r => r.TeacherId == actor && (r.Status != RequestStatus.Pending) == history),
            UserRole.Tutor => requests.Where(r => r.Status == RequestStatus.AwaitingCurator),
            _ => throw new UnauthorizedAccessException()
        };
        return visible.OrderByDescending(r => r.CreatedAt).ToListAsync(ct);
    }

    public async Task SaveAsync(MentorshipRequest request, CancellationToken ct)
    {
        if (db.Entry(request).State == EntityState.Detached) db.Add(request);
        if (request.Status == RequestStatus.Accepted)
            db.Add(new MentorshipPair { RequestId = request.Id });
        await db.SaveChangesAsync(ct);
        await db.Database.CommitTransactionAsync(ct);
    }
}
