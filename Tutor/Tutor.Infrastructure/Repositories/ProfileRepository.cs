using Microsoft.EntityFrameworkCore;
using Tutor.Application.Mentors;
using Tutor.Domain.Mentorship;
using Tutor.Domain.Questionnaires;
using Tutor.Domain.Users;

namespace Tutor.Infrastructure.Repositories;

internal sealed class ProfileRepository(TutorDbContext db) : IProfileRepository
{
    public Task<Dictionary<Guid, Questionnaire>> LoadAsync(Guid[] ids, CancellationToken ct) =>
        db.Set<Questionnaire>().AsNoTracking().AsSplitQuery()
            .Where(q => ids.Contains(q.UserId) && db.Users.Any(u => u.Id == q.UserId &&
                (q.TeacherInfo == null || u.Role == UserRole.Mentor)))
            .Include(q => q.TeacherInfo)
            .Include(q => q.Skills.OrderBy(s => s.Skill.Name)).ThenInclude(s => s.Skill)
            .Include(q => q.Availability.OrderBy(a => a.DayOfWeek).ThenBy(a => a.StartTime))
            .ToDictionaryAsync(q => q.UserId, ct);

    public Task<Dictionary<Guid, int>> ActiveCountsAsync(Guid[] ids, CancellationToken ct) =>
        db.Set<MentorshipPair>().Where(p => p.Status == PairStatus.Active && ids.Contains(p.Request.TeacherId))
            .GroupBy(p => p.Request.TeacherId).Select(g => new { Id = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Id, x => x.Count, ct);

    public Task<List<ReviewDto>> ReviewsAsync(Guid[] ids, CancellationToken ct) =>
        (from review in db.Set<Review>()
         join pair in db.Set<MentorshipPair>() on review.PairId equals pair.Id
         where ids.Contains(pair.Request.TeacherId)
         orderby review.CreatedAt descending
         select new ReviewDto(pair.Request.TeacherId,
             db.Set<Questionnaire>().Where(q => q.UserId == pair.Request.StudentId).Select(q => q.FirstName).FirstOrDefault(),
             review.Usefulness, review.Communication, review.Punctuality, review.Comment, review.CreatedAt)).ToListAsync(ct);
}
