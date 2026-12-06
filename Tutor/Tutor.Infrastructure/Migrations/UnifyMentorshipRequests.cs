using FluentMigrator;

namespace Tutor.Infrastructure.Migrations;

[Migration(20261205000200, "Use one mentorship request and one goals array")]
public sealed class UnifyMentorshipRequests : ForwardOnlyMigration
{
    public override void Up() => Execute.Sql("""
        DROP TABLE applications;
        ALTER TABLE requests_for_mentorship
            DROP CONSTRAINT requests_for_mentorship_status_check,
            ADD CONSTRAINT requests_for_mentorship_status_check
                CHECK (status IN ('Pending','AwaitingCurator','Accepted','Declined','DeclinedByCurator','Cancelled')),
            ADD COLUMN "CreatedAt" timestamptz NOT NULL DEFAULT now(),
            ADD COLUMN "MentorDecisionAt" timestamptz,
            ADD COLUMN "TutorDecisionAt" timestamptz,
            ADD COLUMN "ReasonForRefusal" varchar(255),
            ADD COLUMN "Comment" varchar(255),
            ADD COLUMN "Question" varchar(255),
            ADD COLUMN "Answer" varchar(255);
        CREATE INDEX ix_request_participants ON requests_for_mentorship(teacher_id,student_id,status);
        ALTER TABLE questionnaires ADD COLUMN IF NOT EXISTS "Goals" text[] NOT NULL DEFAULT '{}';
        UPDATE questionnaires SET "Goals" = ARRAY[goal_description] WHERE cardinality("Goals") = 0;
        ALTER TABLE questionnaires DROP COLUMN goal_description;
        ALTER TABLE questionnaires RENAME COLUMN "Goals" TO goals;
        """);
}
