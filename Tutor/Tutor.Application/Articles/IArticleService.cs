using FluentResults;

namespace Tutor.Application.Articles;

public interface IArticleService
{
    Task<Result<ArticleDetailDto>> CreateAsync(string title, string content, Guid author, CancellationToken ct);
    Task<Result> UpdateAsync(Guid id, string? title, string? content, CancellationToken ct);
    Task<Result> DeleteAsync(Guid id, CancellationToken ct);
    Task<Result<ListTitlesResponse>> TitlesAsync(int page, int size, CancellationToken ct);
    Task<Result<ArticleDetailDto>> GetAsync(Guid id, CancellationToken ct);
}
