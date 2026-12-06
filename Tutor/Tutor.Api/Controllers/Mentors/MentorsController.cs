using Core.Common.Errors;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Tutor.Application.Mentors;
using Tutor.Application.Mentorship;

namespace Tutor.Controllers.Mentors;

[ApiController]
[Authorize]
[Route("api/mentors")]
public sealed class MentorsController(
    IMentorSearchService service,
    IParticipantProfileService profiles,
    IPairService pairs) : TutorControllerBase
{
    [HttpGet]
    public async Task<ActionResult<MentorSearchResult>> Search([FromQuery] MentorSearchRequest request, CancellationToken ct)
    {
        var result = await service.SearchAsync(GetIdAuthorizedUser(), request, ct);
        return result.ToActionResult();
    }
    
    [HttpGet("me/statistics"), Authorize(Roles = "Mentor")]
    public Task<MentorStatistics> Statistics(CancellationToken ct) =>
        pairs.StatisticsAsync(GetIdAuthorizedUser(), ct);

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<MentorProfileDto>> FindById(Guid id, CancellationToken ct)
    {
        var result = (await profiles.MentorsAsync(GetIdAuthorizedUser(), [id], ct)).SingleOrDefault();
        return result == null ? NotFound() : Ok(result);
    }
}
