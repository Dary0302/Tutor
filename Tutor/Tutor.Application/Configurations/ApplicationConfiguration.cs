using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Tutor.Application.Applications;
using Tutor.Application.Articles;
using Tutor.Application.Auth;
using Tutor.Application.Gamification;
using Tutor.Application.Goals;
using Tutor.Application.Mentors;
using Tutor.Application.Mentorship;
using Tutor.Application.Questionnaires;
using Tutor.Application.Sessions;

namespace Tutor.Application.Configurations;

public static class ApplicationConfiguration
{
    public static IServiceCollection AddApplicationServices(this IServiceCollection services)
    {
        services.TryAddSingleton(TimeProvider.System);
        return services
            .AddScoped<IApplicationService, ApplicationService>()
            .AddScoped<IArticleService, ArticleService>()
            .AddScoped<IAuthService, AuthService>()
            .AddScoped<IChatService, ChatService>()
            .AddScoped<IGamificationService, GamificationService>()
            .AddScoped<IGoalProgressService, GoalProgressService>()
            .AddScoped<IGoalService, GoalService>()
            .AddScoped<IGoalWorkflowService, GoalWorkflowService>()
            .AddScoped<IMentorCompatibilityService, MentorCompatibilityService>()
            .AddScoped<IMentorSearchService, MentorSearchService>()
            .AddScoped<IPairService, PairService>()
            .AddScoped<IParticipantProfileService, ParticipantProfileService>()
            .AddScoped<IQuestionnaireService, QuestionnaireService>()
            .AddScoped<ISessionService, SessionService>()
            .AddScoped<ITicketService, TicketService>()
            .AddAutoMapper(_ => { }, typeof(QuestionnaireProfile));
    }
}
