using Tutor.Domain.Articles;

namespace Tutor.Application.Articles;

public interface IArticleRepository
{
    Task<Article?> GetByIdAsync(Guid id, CancellationToken ct);
    Task<bool> SaveAsync(Article article, CancellationToken ct, bool delete = false);
    Task<ListTitlesResponse> PageAsync(int page, int size, CancellationToken ct);
}
