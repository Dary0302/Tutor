using Tutor.Application.Articles;

namespace Tutor.Controllers.Articles;

public record GetAllTitlesRequest( 
    int PageNumber,
    int PageSize);

public record CreateArticleRequest(
    string Title,
    string Content);
    
public record UpdateArticleRequest(string? Content, string? Title);
    
public sealed record ArticleResponse(string Message, int Status, ArticleDetailDto? Data, ListTitlesResponse? ListTitles);
