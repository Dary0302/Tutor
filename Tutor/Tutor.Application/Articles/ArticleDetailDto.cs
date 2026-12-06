namespace Tutor.Application.Articles;

public sealed record ArticleDetailDto(
    Guid Id,
    string Title,
    string Content,
    Guid AuthorId,
    string S3Key);
