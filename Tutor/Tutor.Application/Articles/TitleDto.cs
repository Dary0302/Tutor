namespace Tutor.Application.Articles;

public sealed record TitleResponse(
    string Title,
    Guid Id,
    Guid AuthorId);

public sealed record ListTitlesResponse(
    List<TitleResponse> Requests,
    int TotalCount,
    int PageNumber,
    int PageSize);
