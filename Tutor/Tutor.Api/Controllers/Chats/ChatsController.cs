using System.ComponentModel.DataAnnotations;
using Core.Common.Errors;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Tutor.Application.Mentorship;
using Tutor.Domain.Mentorship;

namespace Tutor.Controllers.Chats;

[ApiController, Route("api/chats"), Authorize(Roles = "Student,Mentor")]
public sealed class ChatsController(IChatService service) : TutorControllerBase
{
    [HttpGet]
    public Task<List<DialogDto>> Dialogs(CancellationToken ct) => service.DialogsAsync(GetIdAuthorizedUser(), ct);

    [HttpGet("{id:guid}/messages")]
    public async Task<ActionResult<List<ChatMessage>>> History(Guid id, CancellationToken ct,
        [Range(0, int.MaxValue)] int offset = 0, [Range(1, 100)] int limit = 50) =>
        (await service.HistoryAsync(GetIdAuthorizedUser(), id, offset, limit, ct)).ToActionResult();

    [HttpPost("{id:guid}/messages")]
    public async Task<ActionResult<ChatMessage>> Send(Guid id, MessageBody input, CancellationToken ct) =>
        (await service.SendAsync(GetIdAuthorizedUser(), id, input.Text, ct)).ToActionResult();
}
