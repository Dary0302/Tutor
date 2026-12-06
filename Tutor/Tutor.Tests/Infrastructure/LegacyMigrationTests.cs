using FluentMigrator.Runner;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using NUnit.Framework;
using Tutor.Infrastructure.Migrations;

namespace Tutor.Tests.Infrastructure;

public sealed class LegacyMigrationTests
{
    [Test]
    public async Task UpgradePreservesGoalsAndDiscardsObsoleteApplications()
    {
        var admin = Environment.GetEnvironmentVariable("TUTOR_TEST_POSTGRES");
        if (string.IsNullOrWhiteSpace(admin)) Assert.Ignore("Set TUTOR_TEST_POSTGRES for the migration test.");
        var database = $"tutor_upgrade_{Guid.NewGuid():N}";
        await using var server = new NpgsqlConnection(admin);
        await server.OpenAsync();
        await new NpgsqlCommand($"CREATE DATABASE {database}", server).ExecuteNonQueryAsync();
        try
        {
            var cs = new NpgsqlConnectionStringBuilder(admin) { Database = database, Pooling = false }.ConnectionString;
            using var provider = new ServiceCollection().AddFluentMigratorCore()
                .ConfigureRunner(b => b.AddPostgres().WithGlobalConnectionString(cs)
                    .ScanIn(typeof(MigrationMarker).Assembly).For.Migrations()
                    .ConfigureGlobalProcessorOptions(o => o.ProviderSwitches = "Force Quote=false"))
                .BuildServiceProvider();
            using var scope = provider.CreateScope();
            var runner = scope.ServiceProvider.GetRequiredService<IMigrationRunner>();
            runner.MigrateUp(20261122000100);
            await using var connection = new NpgsqlConnection(cs);
            await connection.OpenAsync();
            await using var seed = new NpgsqlCommand("""
                INSERT INTO "Users" ("Id","Name","Password","Role","TotalBalance","TotalPoints","CreatedAt")
                  SELECT gen_random_uuid(),role,'unused',role,0,0,now() FROM (VALUES ('Mentor'),('Student')) u(role);
                INSERT INTO questionnaires(id,first_name,last_name,city,education,goal_description,
                    communication_format,months_number_min,months_number_max,hours_number_week,user_id)
                  SELECT gen_random_uuid(),'Анна','Ли','Пермь','Вуз','Научиться SQL','Online',1,3,2,"Id" FROM "Users";
                INSERT INTO teacher_info(teacher_questionnaire_id,place_of_work,position,years_experience,max_students)
                  SELECT q.id,'Company','Developer',5,3 FROM questionnaires q JOIN "Users" u ON q.user_id=u."Id"
                  WHERE u."Role"='Mentor';
                INSERT INTO applications(id,student,mentor,"mentorsAproove","tutorsAproove")
                  SELECT gen_random_uuid(),s."Id",m."Id",true,true FROM "Users" s CROSS JOIN "Users" m,
                  generate_series(1,2) WHERE s."Role"='Student' AND m."Role"='Mentor';
                """, connection);
            await seed.ExecuteNonQueryAsync();
            runner.MigrateUp();
            await using var check = new NpgsqlCommand("""
                SELECT (SELECT count(*) FROM pairs WHERE status='Active')=0
                   AND (SELECT count(*) FROM questionnaires WHERE goals=ARRAY['Научиться SQL'])=2
                   AND to_regclass('applications') IS NULL
                   AND NOT EXISTS (SELECT FROM information_schema.columns
                       WHERE table_name='questionnaires' AND column_name='goal_description')
                """, connection);
            Assert.That(await check.ExecuteScalarAsync(), Is.True);
        }
        finally
        {
            await new NpgsqlCommand($"DROP DATABASE {database} WITH (FORCE)", server).ExecuteNonQueryAsync();
        }
    }
}
