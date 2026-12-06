using Core.Common.Errors;
using FluentResults;
using Microsoft.Extensions.Options;
using Tutor.Domain.Users;

namespace Tutor.Application.Gamification;

internal sealed class GamificationService(IGamificationRepository repository, IOptionsMonitor<GamificationOptions> options) : IGamificationService
{
    public async Task<Result<IReadOnlyList<LeaderboardEntryDto>>> GetLeaderboardAsync(UserRole role,
        LeaderboardRequest request, CancellationToken ct)
    {
        if (role is not (UserRole.Student or UserRole.Mentor))
            return Result.Fail(AppError.Forbidden());

        var leaders = await repository.GetLeadersAsync(role, request.Limit, options.CurrentValue, ct);
        var entries = new List<LeaderboardEntryDto>(leaders.Count);
        long rank = 0;
        for (var i = 0; i < leaders.Count; i++)
        {
            var leader = leaders[i];
            if (i == 0 || leader.Points != leaders[i - 1].Points)
                rank = i + 1;
            entries.Add(new LeaderboardEntryDto(leader.UserId, leader.FirstName, leader.LastName, leader.Points, rank));
        }

        return Result.Ok<IReadOnlyList<LeaderboardEntryDto>>(entries);
    }

    public async Task<Result<GamificationProfileDto>> GetProfileAsync(Guid userId, UserRole role, CancellationToken ct)
    {
        if (role is not (UserRole.Student or UserRole.Mentor))
            return Result.Fail(AppError.Forbidden());

        var progress = await repository.GetProgressAsync(userId, role, options.CurrentValue, ct);
        if (progress is null)
            return Result.Fail(AppError.NotFound("Профиль геймификации не найден."));

        var catalog = Catalog(role, progress);
        return Result.Ok(new GamificationProfileDto(progress.Points, progress.Rank,
            catalog.Where(a => a.Earned).Select(a => new AchievementDto(a.Code, a.Title, a.Description)).ToList(), catalog));
    }

    private static List<AchievementProgress> Catalog(UserRole role, GamificationProgress p)
    {
        var student = role == UserRole.Student;
        List<AchievementProgress> result =
        [
            new("profile_completed", "Знакомство", "Заполнить анкету участника", p.HasQuestionnaire ? 1 : 0, 1),
            new("first_session", "Первая сессия", "Завершить одну сессию", p.Sessions, 1),
            new("five_sessions", "В рабочем ритме", "Завершить пять сессий", p.Sessions, 5),
            student ? new("first_goal", "Первая цель", "Получить подтверждение цели", p.Goals, 1)
                : new("first_student_goal", "Первый результат", "Помочь студенту выполнить цель", p.Goals, 1),
            student ? new("three_goals", "Три цели", "Выполнить три цели", p.Goals, 3)
                : new("three_student_goals", "Три результата", "Помочь студентам выполнить три цели", p.Goals, 3)
        ];
        if (student)
        {
            result.Add(new("five_tasks", "Практика", "Выполнить пять заданий", p.Tasks, 5));
            result.Add(new("ten_goals", "Позади 10 целей", "Выполнить десять целей", p.Goals, 10));
        }
        else
        {
            result.Add(new("hundred_sessions", "100 сессий", "Провести сто встреч", p.Sessions, 100));
            result.Add(new("top_mentor", "Топ ментор", "Войти в тройку лидеров с положительным балансом",
                p.Points > 0 && p.Rank is >= 1 and <= 3 ? 1 : 0, 1));
        }
        return result;
    }
}
