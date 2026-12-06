using Microsoft.EntityFrameworkCore;
using Tutor.Application.Mentorship;
using Tutor.Domain.Mentorship;

namespace Tutor.Infrastructure.Repositories;

internal sealed class TicketRepository(TutorDbContext db) : ITicketRepository
{
    private IQueryable<Ticket> Visible(Guid? author) =>
        db.Set<Ticket>().AsNoTracking().Where(t => author == null || t.AuthorId == author);

    public Task<bool> IsParticipantAsync(Guid actor, Guid pair, CancellationToken ct) =>
        db.Set<MentorshipPair>().AnyAsync(p => p.Id == pair &&
            (p.Request.StudentId == actor || p.Request.TeacherId == actor), ct);

    public async Task CreateAsync(Ticket ticket, CancellationToken ct)
    {
        db.Add(ticket);
        await db.SaveChangesAsync(ct);
    }

    public async Task<TicketList> ListAsync(Guid? author, string? status, string? category, CancellationToken ct)
    {
        var query = Visible(author);
        if (category != null) query = query.Where(t => t.Category == category);
        var counts = await query.GroupBy(t => t.Status).Select(g => new TicketCount(g.Key, g.Count())).ToListAsync(ct);
        if (status != null) query = query.Where(t => t.Status == status);
        return new(counts, await query.OrderByDescending(t => t.CreatedAt).ToListAsync(ct));
    }

    public async Task<TicketDetails?> DetailsAsync(Guid? author, Guid id, CancellationToken ct)
    {
        var ticket = await Visible(author).SingleOrDefaultAsync(t => t.Id == id, ct);
        if (ticket == null) return null;
        var history = await db.Set<TicketReply>().AsNoTracking().Where(r => r.TicketId == id)
            .OrderBy(r => r.CreatedAt).ToListAsync(ct);
        return new(ticket, history);
    }

    public async Task<IAsyncDisposable> BeginAsync(CancellationToken ct) => await db.Database.BeginTransactionAsync(ct);

    public Task<Ticket?> LockAsync(Guid? author, Guid id, CancellationToken ct) =>
        db.Set<Ticket>().FromSql($"SELECT * FROM \"Ticket\" WHERE \"Id\"={id} FOR UPDATE")
            .SingleOrDefaultAsync(t => author == null || t.AuthorId == author, ct);

    public async Task SaveReplyAsync(TicketReply reply, CancellationToken ct)
    {
        db.Add(reply);
        await db.SaveChangesAsync(ct);
        await db.Database.CommitTransactionAsync(ct);
    }
}
