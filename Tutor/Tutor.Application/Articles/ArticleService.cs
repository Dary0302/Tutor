using Core.Common.Errors;
using FluentResults;
using Microsoft.Extensions.Logging;
using Tutor.Domain.Articles;

namespace Tutor.Application.Articles;

internal sealed class ArticleService(IArticleRepository articles, IS3Repository storage, ILogger<ArticleService> logger) : IArticleService
{
    private static bool InvalidTitle(string title) => string.IsNullOrWhiteSpace(title) || title.Length > 255;

    public async Task<Result<ArticleDetailDto>> CreateAsync(string title, string content, Guid author, CancellationToken ct)
    {
        if (InvalidTitle(title) || string.IsNullOrWhiteSpace(content)) return Result.Fail(AppError.Validation());
        var id = Guid.NewGuid();
        var key = $"articles/{id:N}.md";
        await storage.UploadAsync(key, content, ct);
        var article = new Article { Id = id, Title = title.Trim(), AuthorId = author, S3Key = key };
        if (!await articles.SaveAsync(article, ct))
        {
            await TryDeleteObjectAsync(key);
            return Result.Fail(AppError.Conflict("Не удалось сохранить статью."));
        }
        return Result.Ok(new ArticleDetailDto(id, article.Title, content, author, key));
    }

    public async Task<Result> UpdateAsync(Guid id, string? title, string? content, CancellationToken ct)
    {
        if (content == null && title == null || title != null && InvalidTitle(title) ||
            content != null && string.IsNullOrWhiteSpace(content)) return Result.Fail(AppError.Validation());
        var article = await articles.GetByIdAsync(id, ct);
        if (article == null) return Result.Fail(AppError.NotFound());
        if (content != null) await storage.UploadAsync(article.S3Key, content, ct);
        if (title == null || article.Title == title.Trim()) return Result.Ok();
        article.Title = title.Trim();
        if (await articles.SaveAsync(article, ct)) return Result.Ok();
        if (content != null) logger.LogWarning("Article {Id} content updated but title not saved", id);
        return Result.Fail(AppError.Conflict());
    }

    public async Task<Result> DeleteAsync(Guid id, CancellationToken ct)
    {
        var article = await articles.GetByIdAsync(id, ct);
        if (article == null) return Result.Fail(AppError.NotFound());
        if (!await articles.SaveAsync(article, ct, delete: true)) return Result.Fail(AppError.Conflict());
        await TryDeleteObjectAsync(article.S3Key);
        return Result.Ok();
    }

    private async Task TryDeleteObjectAsync(string key)
    {
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        try
        {
            await storage.DeleteAsync(key, timeout.Token);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Could not delete article object {Key} from S3", key);
        }
    }

    public async Task<Result<ListTitlesResponse>> TitlesAsync(int page, int size, CancellationToken ct)
    {
        if (page <= 0 || size is < 1 or > 100 || (page - 1L) * size > int.MaxValue)
            return Result.Fail(AppError.Validation());
        return Result.Ok(await articles.PageAsync(page, size, ct));
    }

    public async Task<Result<ArticleDetailDto>> GetAsync(Guid id, CancellationToken ct)
    {
        var article = await articles.GetByIdAsync(id, ct);
        if (article == null) return Result.Fail(AppError.NotFound());
        return Result.Ok(new ArticleDetailDto(id, article.Title, storage.GetPreSignedUrl(article.S3Key), article.AuthorId, article.S3Key));
    }
}
