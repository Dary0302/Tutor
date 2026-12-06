using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Tutor.Application.Mentors;

namespace Tutor.Controllers.Comparison;

[ApiController, Authorize(Roles = "Student,Mentor"), Route("api/comparison")]
public sealed class ComparisonController(IParticipantProfileService profiles) : TutorControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<MentorProfileDto>>> Compare([FromQuery] Guid[] id, CancellationToken ct)
    {
        if (id.Length is < 1 or > 10) return BadRequest();
        var ids = id.Distinct().ToArray();
        var items = await profiles.MentorsAsync(GetIdAuthorizedUser(), ids, ct);
        return items.Count == ids.Length ? Ok(items) : NotFound();
    }
}
