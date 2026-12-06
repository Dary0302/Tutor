using System.ComponentModel.DataAnnotations;

namespace Tutor.Controllers.Reviews;

public sealed record RateMentor([Range(1, 5)] int Usefulness, [Range(1, 5)] int Communication,
    [Range(1, 5)] int Punctuality, [MaxLength(2000)] string? Comment);
