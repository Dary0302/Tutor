using Microsoft.EntityFrameworkCore;
using Tutor.Application.Articles;
using Tutor.Domain.Articles;

namespace Tutor.Infrastructure.Articles;

internal sealed class ArticleRepository(TutorDbContext db) : IArticleRepository
{
    public Task<Article?> GetByIdAsync(Guid id, CancellationToken ct) =>
        db.Articles.SingleOrDefaultAsync(a => a.Id == id, ct);

    public async Task<bool> SaveAsync(Article article, CancellationToken ct, bool delete = false)
    {
        if (delete) db.Remove(article);
        else if (db.Entry(article).State == EntityState.Detached) db.Add(article);

        try
        {
            await db.SaveChangesAsync(ct);
            return true;
        }
        catch (DbUpdateException)
        {
            db.ChangeTracker.Clear();
            return false;
        }
    }

    public async Task<ListTitlesResponse> PageAsync(int page, int size, CancellationToken ct)
    {
        var count = await db.Articles.CountAsync(ct);
        var items = await db.Articles.OrderBy(a => a.Title).ThenBy(a => a.Id).Skip((page - 1) * size).Take(size)
            .Select(a => new TitleResponse(a.Title, a.Id, a.AuthorId)).ToListAsync(ct);
        return new(items, count, page, size);
    }
}
