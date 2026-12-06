using System.ComponentModel.DataAnnotations;
using Tutor.Domain.Mentorship;

namespace Tutor.Controllers.Pairs;

public sealed record EndPair(PairEndReason Reason, [MaxLength(2000)] string? Comment);
