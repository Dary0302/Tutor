using System.ComponentModel.DataAnnotations;

namespace Tutor.Controllers.Chats;

public sealed record MessageBody([Required, MaxLength(4000)] string Text);
