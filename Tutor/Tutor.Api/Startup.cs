using Core.Common.Extensions;
using Core.Common.Extensions.Validation;
using Core.Common.HttpLogic;
using Tutor.Application.Configurations;
using Tutor.Application.Gamification;
using Tutor.Authentication;
using Tutor.Infrastructure.Configurations;
using Tutor.Validators;

namespace Tutor;

public class Startup(IConfiguration configuration)
{
    public void ConfigureServices(IServiceCollection services)
    {
        services
            .Configure<GamificationOptions>(configuration.GetSection(GamificationOptions.Section))
            .AddInfrastructureServices(configuration)
            .AddApplicationServices()
            .AddCorsPolicy()
            .AddExceptionHandler<ExceptionHandler>()
            .AddProblemDetails()
            .AddOpenApi("Tutor", typeof(ApplicationConfiguration))
            .AddAuthentication(configuration)
            .AddValidation<IValidationMarker>()
            .AddControllers();
    }

    public void Configure(IApplicationBuilder app)
    {
        app
            .UseExceptionHandler()
            .UseRouting()
            .UseCorsPolicy()
            .UseAuthentication()
            .UseAuthorization()
            .UseOpenApi()
            .UseEndpoints(endpoints =>
                {
                    endpoints.MapControllers();
                }
            );
    }
}
