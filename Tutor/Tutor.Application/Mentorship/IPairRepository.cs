using Tutor.Domain.Mentorship;

namespace Tutor.Application.Mentorship;

public interface IPairRepository
{
    Task<List<MentorshipPair>> VisibleAsync(Guid actor, Guid? id, CancellationToken ct);
    Task<List<PairGoal>> GoalsAsync(Guid[] ids, CancellationToken ct);
    Task<List<MentoringSession>> UpcomingAsync(Guid[] ids, CancellationToken ct);
    Task<MentorStatistics> StatisticsAsync(Guid actor, CancellationToken ct);
    Task<IAsyncDisposable> BeginAsync(CancellationToken ct);
    Task<MentorshipPair?> LockAsync(Guid id, Guid actor, CancellationToken ct);
    Task EndAsync(MentorshipPair pair, CancellationToken ct);
    Task<bool> ReviewedAsync(Guid id, CancellationToken ct);
    Task<bool> SaveReviewAsync(Guid teacher, Review review, CancellationToken ct);
    Task<List<DialogDto>> DialogsAsync(Guid actor, CancellationToken ct);
    Task<List<ChatMessage>?> MessagesAsync(Guid actor, Guid id, int offset, int limit, CancellationToken ct);
    Task SendAsync(ChatMessage message, CancellationToken ct);
}
