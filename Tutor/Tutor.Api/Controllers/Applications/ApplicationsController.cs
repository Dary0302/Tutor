using Core.Common.Errors;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Tutor.Application.Applications;
using Tutor.Domain.Users;

namespace Tutor.Controllers.Applications;

[ApiController, Authorize, Route("api/applications")]
public sealed class ApplicationsController(IApplicationService service) : TutorControllerBase
{
    [HttpPost, Authorize(Roles = "Student")]
    [ProducesResponseType<ApplicationCreated>(StatusCodes.Status201Created)]
    public async Task<ActionResult<ApplicationCreated>> Create(SubmitApplication input, CancellationToken ct)
    {
        var result = await service.CreateAsync(GetIdAuthorizedUser(), input, ct);
        if (result.IsFailed) return result.ToResult().ToActionResult();
        return StatusCode(201, new ApplicationCreated("created", 201, result.Value));
    }

    [HttpDelete, Authorize(Roles = "Student")]
    public Task<IActionResult> Delete(Guid id, CancellationToken ct) => Change(id, Decision.Cancel, null, ct);

    [HttpGet, Authorize(Roles = "Student")]
    public Task<ActionResult<ApplicationList>> Students(CancellationToken ct) => List(false, ct);

    [HttpGet("mentor/get"), Authorize(Roles = "Mentor")]
    public Task<ActionResult<ApplicationList>> Incoming(CancellationToken ct) => List(false, ct);

    [HttpGet("mentor/old/get"), Authorize(Roles = "Mentor")]
    public Task<ActionResult<ApplicationList>> History(CancellationToken ct) => List(true, ct);

    [HttpGet("tutor/get"), Authorize(Roles = "Tutor")]
    public Task<ActionResult<ApplicationList>> Queue(CancellationToken ct) => List(false, ct);

    private async Task<ActionResult<ApplicationList>> List(bool old, CancellationToken ct)
    {
        var role = GetRoleAuthorizedUser().Value;
        var items = await service.ListAsync(GetIdAuthorizedUser(), role, old, ct);
        return Ok(role == UserRole.Tutor
            ? new ApplicationList("", 200, null, items)
            : new ApplicationList("", 200, items, null));
    }

    [HttpPut("mentor/consent"), Authorize(Roles = "Mentor")]
    public Task<IActionResult> Accept(Guid id, CancellationToken ct) => Change(id, Decision.Accept, null, ct);

    [HttpPut("tutor/consent"), Authorize(Roles = "Tutor")]
    public Task<IActionResult> Approve(Guid id, CancellationToken ct,
        [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)] DecisionText? input = null)
        => Change(id, Decision.Accept, input?.Text, ct);

    [HttpPut("mentor/refusal"), Authorize(Roles = "Mentor")]
    public Task<IActionResult> Decline(PlaceApproveRequest request, CancellationToken ct) =>
        Change(request.Id, Decision.Decline, request.ReasonForRefusal, ct);

    [HttpPut("tutor/refusal"), Authorize(Roles = "Tutor")]
    public Task<IActionResult> Reject(PlaceApproveRequest request, CancellationToken ct) =>
        Change(request.Id, Decision.Decline, request.ReasonForRefusal, ct);

    [HttpPut("{id:guid}/question"), Authorize(Roles = "Mentor")]
    public Task<IActionResult> Ask(Guid id, DecisionText input, CancellationToken ct) => Change(id, Decision.Ask, input.Text, ct);

    [HttpPut("{id:guid}/answer"), Authorize(Roles = "Student")]
    public Task<IActionResult> Answer(Guid id, DecisionText input, CancellationToken ct) => Change(id, Decision.Answer, input.Text, ct);

    private async Task<IActionResult> Change(Guid id, Decision action, string? text, CancellationToken ct)
    {
        var result = await service.DecideAsync(id, GetIdAuthorizedUser(), GetRoleAuthorizedUser().Value, action, text, ct);
        if (result.IsFailed) return result.ToActionResult();
        return action == Decision.Cancel ? NoContent() : Ok(new ApplicationUpdated("Updated", 200));
    }
}
