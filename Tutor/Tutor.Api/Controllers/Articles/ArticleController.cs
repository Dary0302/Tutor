using Core.Common.Errors;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Tutor.Application.Articles;

namespace Tutor.Controllers.Articles;

[ApiController, Route("api/articles")]
public sealed class ArticleController(IArticleService service) : TutorControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List(CancellationToken ct, int pageNumber = 1, int pageSize = 10)
    {
        var result = await service.TitlesAsync(pageNumber, pageSize, ct);
        return result.IsFailed ? result.ToResult().ToActionResult() : Ok(new ArticleResponse("", 200, null, result.Value));
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct)
    {
        var result = await service.GetAsync(id, ct);
        return result.IsFailed ? result.ToResult().ToActionResult() : Ok(new ArticleResponse("", 200, result.Value, null));
    }

    [HttpPost, Authorize(Roles = "Tutor")]
    public async Task<IActionResult> Create(CreateArticleRequest input, CancellationToken ct)
    {
        var result = await service.CreateAsync(input.Title, input.Content, GetIdAuthorizedUser(), ct);
        return result.IsFailed ? result.ToResult().ToActionResult() : StatusCode(201, new ArticleResponse("created", 201, result.Value, null));
    }

    [HttpPut("{id:guid}"), Authorize(Roles = "Tutor")]
    public async Task<IActionResult> Update(Guid id, UpdateArticleRequest input, CancellationToken ct)
    {
        var result = await service.UpdateAsync(id, input.Title, input.Content, ct);
        return result.IsFailed ? result.ToActionResult() : Ok(new ArticleResponse("updated", 200, null, null));
    }

    [HttpDelete("{id:guid}"), Authorize(Roles = "Tutor")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct) => (await service.DeleteAsync(id, ct)).ToActionResult();
}
