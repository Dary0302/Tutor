using Core.Common.Errors;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Tutor.Application.Mentorship;
using Tutor.Domain.Mentorship;

namespace Tutor.Controllers.Reviews;

[ApiController, Authorize(Roles = "Student"), Route("api/pairs/{id:guid}/review")]
public sealed class ReviewsController(IPairService service) : TutorControllerBase
{
    [HttpPost]
    public async Task<IActionResult> Rate(Guid id, RateMentor input, CancellationToken ct)
    {
        var review = new Review { PairId = id, Comment = input.Comment, Communication = input.Communication,
            Punctuality = input.Punctuality, Usefulness = input.Usefulness };
        return (await service.ReviewAsync(GetIdAuthorizedUser(), review, ct)).ToActionResult();
    }
}
