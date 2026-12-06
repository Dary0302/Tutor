using AutoMapper;

namespace Tutor.Application.Goals;

internal sealed class GoalProgressService(IGoalRepository repository, IMapper mapper) : IGoalProgressService
{
    public async Task<IReadOnlyList<SkillProgressDto>> GetAsync(Guid userId, Guid? pairId, CancellationToken ct)
    {
        var counts = await repository.GetProgressAsync(userId, pairId, ct);
        return mapper.Map<List<SkillProgressDto>>(counts);
    }
}
