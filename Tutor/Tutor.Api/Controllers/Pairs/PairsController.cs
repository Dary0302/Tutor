using Core.Common.Errors;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Tutor.Application.Mentorship;

namespace Tutor.Controllers.Pairs;

[ApiController, Authorize(Roles = "Student,Mentor"), Route("api/pairs")]
public sealed class PairsController(IPairService service) : TutorControllerBase
{
    [HttpGet]
    public Task<List<PairDto>> List(CancellationToken ct) => service.ReadAsync(GetIdAuthorizedUser(), null, ct);

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<PairDto>> Details(Guid id, CancellationToken ct)
    {
        var pair = (await service.ReadAsync(GetIdAuthorizedUser(), id, ct)).SingleOrDefault();
        return pair == null ? NotFound() : Ok(pair);
    }

    [HttpPost("{id:guid}/end")]
    public async Task<IActionResult> End(Guid id, EndPair input, CancellationToken ct) =>
        (await service.EndAsync(GetIdAuthorizedUser(), id, input.Reason, input.Comment, ct)).ToActionResult();
}
