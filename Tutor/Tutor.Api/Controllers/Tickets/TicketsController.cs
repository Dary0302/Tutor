using Core.Common.Errors;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Tutor.Application.Mentorship;
using Tutor.Domain.Mentorship;

namespace Tutor.Controllers.Tickets;

[ApiController, Route("api/tickets"), Authorize(Roles = "Student,Mentor,Tutor")]
public sealed class TicketsController(ITicketService service) : TutorControllerBase
{
    private Guid Actor => GetIdAuthorizedUser();
    private bool Curator => User.IsInRole("Tutor");

    [HttpPost, Authorize(Roles = "Student,Mentor")]
    public async Task<ActionResult<Ticket>> Create(NewTicket input, CancellationToken ct) =>
        (await service.CreateAsync(Actor, input, ct)).ToActionResult();

    [HttpGet]
    public Task<TicketList> List(string? status, string? category, CancellationToken ct) =>
        service.ListAsync(Actor, Curator, status, category, ct);

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<TicketDetails>> Details(Guid id, CancellationToken ct) =>
        (await service.DetailsAsync(Actor, Curator, id, ct)).ToActionResult();

    [HttpPost("{id:guid}/replies")]
    public async Task<IActionResult> Reply(Guid id, ReplyTicket input, CancellationToken ct) =>
        (await service.ReplyAsync(Actor, Curator, id, input, ct)).ToActionResult();
}
