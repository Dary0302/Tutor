using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using NUnit.Framework;
using Tutor.Application.Articles;
using Tutor.Application.Auth;
using Tutor.Controllers.Users;
using Tutor.Domain.Questionnaires;
using Tutor.Domain.Users;

namespace Tutor.Tests.Infrastructure;

public sealed partial class DomainRepositoryTests
{
    private sealed class Storage : IS3Repository
    {
        public List<string> Uploaded { get; } = [];
        public Task UploadAsync(string key, string text, CancellationToken ct)
        {
            Uploaded.Add(key);
            return Task.CompletedTask;
        }
        public List<string> Deleted { get; } = [];
        public bool FailDelete { get; set; }

        public Task DeleteAsync(string key, CancellationToken ct)
        {
            Deleted.Add(key);
            if (FailDelete) throw new IOException("Storage unavailable");
            return Task.CompletedTask;
        }
        public string GetPreSignedUrl(string key) => "https://example.test/" + key;
    }

    private async Task<WebApplication> Api()
    {
        var builder = WebApplication.CreateBuilder();
        builder.Logging.ClearProviders();
        builder.WebHost.UseUrls("http://127.0.0.1:0");
        builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:DefaultConnection"] = scope!.ServiceProvider.GetRequiredService<IConfiguration>().GetConnectionString("DefaultConnection"),
            ["Jwt:Issuer"] = "Tutor.Api", ["Jwt:Audience"] = "Tutor",
            ["Jwt:SigningKey"] = Convert.ToHexString(RandomNumberGenerator.GetBytes(32))
        });
        new Startup(builder.Configuration).ConfigureServices(builder.Services);
        builder.Services.AddSingleton<IS3Repository, Storage>();
        builder.Services.AddControllers().AddApplicationPart(typeof(AuthController).Assembly);
        var app = builder.Build();
        app.UseDeveloperExceptionPage();
        app.UseRouting();
        app.UseAuthentication();
        app.UseAuthorization();
        app.MapControllers();
        await app.StartAsync();
        return app;
    }

    private static HttpClient Client(WebApplication app, Guid? id = null, UserRole role = UserRole.Student)
    {
        var url = app.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses.Single();
        var client = new HttpClient { BaseAddress = new Uri(url + "/api/") };
        if (id.HasValue)
        {
            var user = new User { Id = id.Value, Email = $"{id}@example.test", PasswordHash = "", Role = role };
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer",
                app.Services.GetRequiredService<IAccessTokenIssuer>().Issue(user));
        }
        return client;
    }

    private static async Task<JsonElement> Check(Task<HttpResponseMessage> pending, int expected = 200)
    {
        using var response = await pending;
        var body = await response.Content.ReadAsStringAsync();
        Assert.That((int)response.StatusCode, Is.EqualTo(expected), $"{response.RequestMessage?.RequestUri} {body}");
        return body.Length == 0 || expected >= 400 ? default : JsonSerializer.Deserialize<JsonElement>(body);
    }

    private static object Profile(bool mentor) => new
    {
        firstName = "Анна", lastName = "Ли", city = "Пермь", education = "Вуз", goals = new[] { "Цель 1", "Цель 2" },
        skills = new[] { new { name = "SQL" } }, hoursNumberWeek = 2,
        teacherInfo = mentor ? new { about = "Помогаю с SQL", placeOfWork = "Компания", position = "Инженер", yearsExperience = 5, maxStudents = 1 } : null
    };

    [Test]
    public async Task LegacyGoalUpdatePreservesOtherGoals()
    {
        await using var app = await Api();
        using var student = Client(app, await CreateUser(UserRole.Student));
        const string url = "questionnaires/me";
        await Check(student.PutAsJsonAsync(url, Profile(false)), 204);
        var legacy = JsonSerializer.SerializeToNode(Profile(false))!.AsObject();
        legacy.Remove("goals");
        legacy["goalDescription"] = "Новая цель";
        await Check(student.PutAsJsonAsync(url, legacy), 204);
        var saved = await Check(student.GetAsync(url));
        Assert.That(saved.GetProperty("goalDescription").GetString(), Is.EqualTo("Новая цель"));
        Assert.That(saved.GetProperty("goals").Deserialize<string[]>(), Is.EqualTo(new[] { "Новая цель", "Цель 2" }));
    }

    [Test]
    public async Task DecisionsCreateExactlyOnePairAndOnlyMembersCanUseIt()
    {
        await using var app = await Api();
        var mentorId = await CreateUser(UserRole.Mentor);
        using var student = Client(app, await CreateUser(UserRole.Student));
        using var mentor = Client(app, mentorId, UserRole.Mentor);
        using var tutor = Client(app, await CreateUser(UserRole.Tutor), UserRole.Tutor);
        using var other = Client(app, await CreateUser(UserRole.Student));
        using var stranger = Client(app, await CreateUser(UserRole.Mentor), UserRole.Mentor);
        using var guest = Client(app);
        await Check(guest.GetAsync($"comparison?id={mentorId}"), 401);
        await Check(student.PutAsJsonAsync("questionnaires/me", Profile(false)), 204);
        await Check(mentor.PutAsJsonAsync("questionnaires/me", Profile(true)), 204);
        await Check(other.PutAsJsonAsync("questionnaires/me", Profile(false)), 204);
        await Check(stranger.PutAsJsonAsync("questionnaires/me", Profile(true)), 204);
        var strangerId = (await Check(stranger.GetAsync("auth/get-me"))).GetProperty("id").GetGuid();
        var batch = await Check(student.GetAsync($"comparison?id={strangerId}&id={mentorId}"));
        Assert.That(batch.GetArrayLength(), Is.EqualTo(2));
        Assert.That(batch[0].GetProperty("userId").GetGuid(), Is.EqualTo(strangerId));
        var comparison = await Check(student.GetAsync($"comparison?id={mentorId}"));
        Assert.That(comparison.GetArrayLength(), Is.EqualTo(1));
        var profile = comparison[0];
        Assert.That(profile.GetProperty("about").GetString(), Is.EqualTo("Помогаю с SQL"));
        Assert.That(profile.GetProperty("goals").GetArrayLength(), Is.EqualTo(2));
        var submission = await Check(student.PostAsJsonAsync("applications", new { mentorId, letter = "Привет" }), 201);
        var id = submission.GetProperty("appDetail").GetProperty("id").GetGuid();
        await Check(student.PostAsJsonAsync("applications", new { mentorId }), 409);
        await Check(other.DeleteAsync($"applications?id={id}"), 404);
        await Check(stranger.PutAsync($"applications/mentor/consent?id={id}", null), 404);
        await Check(tutor.PutAsync($"applications/tutor/consent?id={id}", null), 409);
        await Check(mentor.PutAsJsonAsync($"applications/{id}/question", new { text = "Когда?" }));
        await Check(student.PutAsJsonAsync($"applications/{id}/answer", new { text = "Завтра" }));
        await Check(mentor.PutAsync($"applications/mentor/consent?id={id}", null));
        var queue = await Check(tutor.GetAsync("applications/tutor/get"));
        Assert.That(queue.GetProperty("listForTutorApp")[0].GetProperty("letter").GetString(), Is.EqualTo("Привет"));
        var second = (await Check(other.PostAsJsonAsync("applications", new { mentorId }), 201)).GetProperty("appDetail").GetProperty("id").GetGuid();
        await Check(mentor.PutAsync($"applications/mentor/consent?id={second}", null));
        var decisions = await Task.WhenAll(tutor.PutAsync($"applications/tutor/consent?id={id}", null),
            tutor.PutAsync($"applications/tutor/consent?id={second}", null));
        Assert.That(decisions.Select(r => (int)r.StatusCode), Is.EquivalentTo(new[] { 200, 409 }));
        var winner = decisions[0].IsSuccessStatusCode ? student : other;
        var loser = winner == student ? other : student;
        var pairId = (await Check(winner.GetAsync("pairs")))[0].GetProperty("id").GetGuid();
        await Check(winner.GetAsync($"pairs/{pairId}"));
        await Check(loser.GetAsync($"pairs/{pairId}"), 404);
        await Check(mentor.GetAsync("mentors/me/statistics"));
        await Check(winner.PostAsJsonAsync($"chats/{pairId}/messages", new { text = "Привет" }));
        await Check(mentor.GetAsync("chats"));
        await Check(loser.GetAsync($"chats/{pairId}/messages"), 404);
        await Check(mentor.GetAsync($"chats/{pairId}/messages"));
        var time = DateTimeOffset.UtcNow.AddDays(2);
        var session = new { pairId, startsAt = time, endsAt = time.AddHours(1), agenda = "SQL" };
        var sid = (await Check(mentor.PostAsJsonAsync("sessions", session))).GetProperty("id").GetGuid();
        await Check(mentor.PostAsJsonAsync("sessions", session), 409);
        await Check(winner.GetAsync($"sessions/{sid}"));
        await Check(mentor.PutAsJsonAsync($"sessions/{sid}/move", new { pairId, startsAt = time.AddHours(1), endsAt = time.AddHours(2) }), 204);
        var skill = new Skill { Name = Guid.NewGuid().ToString() };
        await Repository<Skill>().AddAsync(skill);
        var goal = await Check(mentor.PostAsJsonAsync("goals", new { pairId, skillId = skill.Id, title = "SQL", tasks = new[] { new { name = "JOIN" } } }));
        var summary = (await Check(winner.GetAsync("pairs")))[0];
        Assert.That(summary.GetProperty("nextSession").GetProperty("id").GetGuid(), Is.EqualTo(sid));
        Assert.That(summary.GetProperty("progress")[0].GetProperty("totalTasks").GetInt32(), Is.EqualTo(1));
        var gid = goal.GetProperty("id").GetGuid();
        var task = goal.GetProperty("tasks")[0].GetProperty("id").GetGuid();
        await Check(mentor.PatchAsJsonAsync($"goals/{gid}", new { title = "Базы данных", tasks = new Dictionary<Guid,string> { [task] = "SELECT" } }));
        var done = $"goals/{gid}/tasks/{task}/completion";
        await Check(winner.PutAsJsonAsync(done, new { isCompleted = true }));
        await Check(mentor.PostAsJsonAsync($"goals/{gid}/return", new { taskIds = new[] { task }, comment = "Исправить" }));
        await Check(winner.PutAsJsonAsync(done, new { isCompleted = true }));
        await Check(mentor.PostAsync($"goals/{gid}/confirm", null));
        await Check(winner.PostAsJsonAsync($"pairs/{pairId}/end", new { reason = 0 }), 204);
        var review = new { usefulness = 5, communication = 4, punctuality = 3 };
        await Check(winner.PostAsJsonAsync($"pairs/{pairId}/review", review), 204);
        await Check(winner.PostAsJsonAsync($"pairs/{pairId}/review", review), 409);
        var updated = await Check(winner.GetAsync($"mentors/{mentorId}"));
        Assert.That(updated.GetProperty("rating").GetDecimal(), Is.EqualTo(4m));
        Assert.That(updated.GetProperty("availablePlaces").GetInt32(), Is.EqualTo(1));
    }

    [Test]
    public async Task SupportIsPrivateAndArticlesCanBeRenamed()
    {
        await using var app = await Api();
        using var author = Client(app, await CreateUser(UserRole.Student));
        using var other = Client(app, await CreateUser(UserRole.Student));
        using var tutor = Client(app, await CreateUser(UserRole.Tutor), UserRole.Tutor);
        var ticket = await Check(author.PostAsJsonAsync("tickets", new { subject = "Вопрос", text = "Как?", category = "Помощь" }));
        var path = "tickets/" + ticket.GetProperty("id").GetGuid();
        await Check(other.GetAsync(path), 404);
        await Check(author.PostAsJsonAsync(path + "/replies", new { status = "Resolved" }), 403);
        await Check(tutor.PostAsJsonAsync(path + "/replies", new { text = "Ответ", status = "Resolved" }), 204);
        await Check(tutor.GetAsync("tickets?status=Resolved"));
        Assert.That((await Check(author.GetAsync(path))).GetProperty("history").GetArrayLength(), Is.EqualTo(1));
        var article = await Check(tutor.PostAsJsonAsync("articles", new { title = "SQL", content = "SELECT" }), 201);
        var url = "articles/" + article.GetProperty("data").GetProperty("id").GetGuid();
        await Check(tutor.PutAsJsonAsync(url, new { title = "New", content = "JOIN" }));
        var updated = (await Check(author.GetAsync(url))).GetProperty("data");
        Assert.That(updated.GetProperty("title").GetString(), Is.EqualTo("New"));
        var storage = (Storage)app.Services.GetRequiredService<IS3Repository>();
        var originalKey = article.GetProperty("data").GetProperty("s3Key").GetString();
        Assert.That(storage.Uploaded, Is.EqualTo(new[] { originalKey, originalKey }));
        Assert.That(storage.Deleted, Is.Empty);
        storage.FailDelete = true;
        await Check(tutor.DeleteAsync(url), 204);
        await Check(tutor.DeleteAsync(url), 404);
        Assert.That(storage.Deleted, Is.EqualTo(new[] { originalKey }));
        await Check(author.GetAsync(url), 404);
        await Check(author.GetAsync("articles?pageNumber=0"), 400);
    }

    [Test]
    public async Task PublicRegistrationRejectsCuratorsAndStudentTokensRotate()
    {
        await using var app = await Api();
        using var client = Client(app);
        var email = $"{Guid.NewGuid()}@example.test";
        await Check(client.PostAsJsonAsync("auth/register", new { email, password = "login", role = 2 }), 400);
        await Check(client.PostAsJsonAsync("auth/register", new { email, password = "login", role = 0 }), 201);
        var login = await Check(client.PostAsJsonAsync("auth/log-in", new { email, password = "login" }));
        var refreshToken = login.GetProperty("data").GetProperty("refreshToken").GetGuid();
        await Check(client.PutAsJsonAsync("auth/refresh", new { refreshToken }));
        await Check(client.PutAsJsonAsync("auth/refresh", new { refreshToken }), 401);
    }
}
