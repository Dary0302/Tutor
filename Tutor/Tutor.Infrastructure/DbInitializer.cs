using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Tutor.Domain.Users;

namespace Tutor.Infrastructure;

public static class DbInitializer
{
    public static async Task SeedAsync(IServiceProvider serviceProvider)
    {
        var logger = serviceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("DbInitializer");
        var db = serviceProvider.GetRequiredService<TutorDbContext>();
        var config = serviceProvider.GetRequiredService<IConfiguration>();
        var email = config["SeedData:CuratorEmail"];
        var password = config["SeedData:CuratorPassword"];
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
        {
            logger.LogWarning("Curator seed credentials are not configured");
            return;
        }

        if (await db.Users.IgnoreQueryFilters().AnyAsync(u => u.Email == email)) return;
        db.Users.Add(new User
        {
            Id = Guid.NewGuid(), Email = email, Role = UserRole.Tutor,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(password)
        });
        await db.SaveChangesAsync();
        logger.LogInformation("Куратор успешно создан.");
    }
}
