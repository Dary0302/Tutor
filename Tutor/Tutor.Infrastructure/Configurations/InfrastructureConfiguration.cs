using Amazon.Runtime;
using Amazon.S3;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Tutor.Application.Applications;
using Tutor.Application.Articles;
using Tutor.Application.Auth;
using Tutor.Application.Gamification;
using Tutor.Application.Goals;
using Tutor.Application.Mentors;
using Tutor.Application.Mentorship;
using Tutor.Application.Questionnaires;
using Tutor.Application.Repositories;
using Tutor.Application.Sessions;
using Tutor.Domain.Articles;
using Tutor.Domain.Billing;
using Tutor.Domain.Mentorship;
using Tutor.Domain.Questionnaires;
using Tutor.Infrastructure.Articles;
using Tutor.Infrastructure.Repositories;
using Tutor.Infrastructure.Users;

namespace Tutor.Infrastructure.Configurations;

public static class InfrastructureConfiguration
{
    public static IServiceCollection AddInfrastructureServices(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection")
                               ?? throw new NullReferenceException("No database connection string found.");

        services.AddDbContextFactory<TutorDbContext>(options => options.UseNpgsql(connectionString));

        services.Configure<StorageOptions>(configuration.GetSection(StorageOptions.SectionName));
        services.AddSingleton<IAmazonS3>(_ =>
        {
            var config = new AmazonS3Config
            {
                ServiceURL = configuration["Storage:ServiceUrl"] ?? "https://s3.yandexcloud.net",
                AuthenticationRegion = configuration["Storage:Region"] ?? "ru-central1",
                ForcePathStyle = true,
                MaxErrorRetry = 0,
            };

            var credentials = new BasicAWSCredentials(
                configuration["Storage:KeyId"], 
                configuration["Storage:SecretKey"]);

            return new AmazonS3Client(credentials, config);
        });

        services.AddScoped<IArticleRepository, ArticleRepository>();
        services.AddScoped<IGamificationRepository, GamificationRepository>();
        services.AddScoped<IGoalRepository, GoalRepository>();
        services.AddScoped<IMentorSearchRepository, MentorSearchRepository>();
        services.AddScoped<IPairRepository, PairRepository>();
        services.AddScoped<IProfileRepository, ProfileRepository>();
        services.AddScoped<IQuestionnaireRepository, QuestionnaireRepository>();
        services.AddScoped<IRequestRepository, RequestRepository>();
        services.AddScoped<IS3Repository, S3Repository>();
        services.AddScoped<ISessionRepository, SessionRepository>();
        services.AddScoped<ITicketRepository, TicketRepository>();
        services.AddScoped<IUserRepository, UserRepository>();

        services.AddGuidRepository<Skill>();
        services.AddGuidRepository<Questionnaire>();
        services.AddGuidRepository<TeacherInfo>();
        services.AddGuidRepository<AvailabilitySlot>();
        services.AddGuidRepository<AccountTransaction>();
        services.AddGuidRepository<Article>();
        services.AddGuidRepository<MentorshipRequest>();
        services.AddGuidRepository<MentorshipPair>();
        services.AddGuidRepository<LearningGoal>();
        services.AddGuidRepository<GoalTask>();
        services.AddGuidRepository<MentoringSession>();
        services.AddRepository<QuestionnaireSkill, QuestionnaireSkillId>(id => [id.SkillId, id.QuestionnaireId]);
        return services;
    }

    private static void AddGuidRepository<TEntity>(this IServiceCollection services) where TEntity : class =>
        services.AddRepository<TEntity, Guid>(id => [id]);

    private static void AddRepository<TEntity, TKey>(this IServiceCollection services, Func<TKey, object?[]> keyValues)
        where TEntity : class =>
        services.AddScoped<IRepository<TEntity, TKey>>(provider =>
            new EfRepository<TEntity, TKey>(provider.GetRequiredService<IDbContextFactory<TutorDbContext>>(), keyValues));
}
