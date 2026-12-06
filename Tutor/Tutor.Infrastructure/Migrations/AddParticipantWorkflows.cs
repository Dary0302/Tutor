using FluentMigrator;

namespace Tutor.Infrastructure.Migrations;

[Migration(20261205000100, "Connect decisions to pairs and add participant workflows")]
public sealed class AddParticipantWorkflows : ForwardOnlyMigration
{
    public override void Up() => Execute.Sql("""
        CREATE COLLATION tutor_search (provider = icu, locale = 'und', deterministic = true);
        ALTER TABLE "Users" ALTER COLUMN "Name" TYPE varchar(255);
        ALTER TABLE teacher_info ADD COLUMN "About" varchar(2000);
        ALTER TABLE pairs ADD COLUMN "EndComment" text;
        ALTER TABLE goals ADD COLUMN "ReviewComment" text;
        ALTER TABLE sessions ADD COLUMN "Comment" text;

        CREATE TABLE "Review" ("PairId" uuid PRIMARY KEY REFERENCES pairs(id),
          "Usefulness" int NOT NULL CHECK ("Usefulness" BETWEEN 1 AND 5),
          "Communication" int NOT NULL CHECK ("Communication" BETWEEN 1 AND 5),
          "Punctuality" int NOT NULL CHECK ("Punctuality" BETWEEN 1 AND 5),
          "Comment" text, "CreatedAt" timestamptz NOT NULL);
        CREATE TABLE "ChatMessage" ("Id" uuid PRIMARY KEY, "PairId" uuid NOT NULL REFERENCES pairs(id),
          "AuthorId" uuid NOT NULL REFERENCES "Users"("Id"), "Text" text NOT NULL, "CreatedAt" timestamptz NOT NULL);
        CREATE INDEX chat_history ON "ChatMessage"("PairId","CreatedAt","Id");
        CREATE TABLE "Ticket" ("Id" uuid PRIMARY KEY, "AuthorId" uuid NOT NULL REFERENCES "Users"("Id"),
          "PairId" uuid REFERENCES pairs(id), "Category" text NOT NULL, "Subject" text NOT NULL,
          "Text" text NOT NULL, "Status" text NOT NULL CHECK ("Status" IN ('New','InProgress','Resolved')),
          "CreatedAt" timestamptz NOT NULL);
        CREATE TABLE "TicketReply" ("Id" uuid PRIMARY KEY, "AuthorId" uuid NOT NULL REFERENCES "Users"("Id"),
          "TicketId" uuid NOT NULL REFERENCES "Ticket"("Id"), "Text" text NOT NULL, "Status" text,
          "CreatedAt" timestamptz NOT NULL);
        CREATE INDEX reply_history ON "TicketReply"("TicketId","CreatedAt");
        """);
}
