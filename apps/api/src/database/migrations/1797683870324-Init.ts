import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Init1797683870324 implements MigrationInterface {
  name = 'Init1797683870324';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "email" character varying(254) NOT NULL, "display_name" character varying(80) NOT NULL, "password_hash" text NOT NULL, "timezone" character varying(64) NOT NULL DEFAULT 'UTC', "streak_minimum" integer NOT NULL DEFAULT '100', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "users_streak_minimum_check" CHECK ("streak_minimum" BETWEEN 1 AND 100000), CONSTRAINT "users_pkey" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE UNIQUE INDEX "users_email_key" ON "users"  ("email") `);
    await queryRunner.query(`CREATE TABLE "auth_sessions" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL, "token_hash" character(64) NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "auth_sessions_pkey" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX "auth_sessions_user_id_idx" ON "auth_sessions"  ("user_id") `);
    await queryRunner.query(`CREATE UNIQUE INDEX "auth_sessions_token_hash_key" ON "auth_sessions"  ("token_hash") `);
    await queryRunner.query(`CREATE INDEX "auth_sessions_expires_at_idx" ON "auth_sessions"  ("expires_at") `);
    await queryRunner.query(`CREATE TYPE "public"."project_kind" AS ENUM('NOVEL', 'SHORT_STORY', 'NONFICTION', 'THESIS', 'SCRIPT', 'OTHER')`);
    await queryRunner.query(`CREATE TYPE "public"."project_status" AS ENUM('PLANNING', 'DRAFTING', 'REVISING', 'PAUSED', 'COMPLETE', 'ABANDONED')`);
    await queryRunner.query(`CREATE TABLE "projects" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL, "title" character varying(120) NOT NULL, "kind" "public"."project_kind" NOT NULL DEFAULT 'NOVEL', "status" "public"."project_status" NOT NULL DEFAULT 'PLANNING', "resume_status" "public"."project_status", "target_words" integer NOT NULL, "starting_words" integer NOT NULL DEFAULT '0', "start_date" date NOT NULL, "deadline" date NOT NULL, "writing_days" smallint NOT NULL DEFAULT '127', "notes" character varying(2000), "completed_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "projects_writing_days_check" CHECK ("writing_days" BETWEEN 1 AND 127), CONSTRAINT "projects_dates_check" CHECK ("deadline" >= "start_date"), CONSTRAINT "projects_starting_words_check" CHECK ("starting_words" >= 0 AND "starting_words" < "target_words"), CONSTRAINT "projects_target_words_check" CHECK ("target_words" BETWEEN 1 AND 10000000), CONSTRAINT "projects_pkey" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX "projects_user_id_status_idx" ON "projects"  ("user_id", "status") `);
    await queryRunner.query(`CREATE TABLE "writing_sessions" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "project_id" uuid NOT NULL, "date" date NOT NULL, "words" integer NOT NULL, "minutes" integer, "note" character varying(500), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "writing_sessions_minutes_check" CHECK ("minutes" IS NULL OR "minutes" BETWEEN 1 AND 1440), CONSTRAINT "writing_sessions_words_check" CHECK ("words" <> 0 AND "words" BETWEEN -100000 AND 100000), CONSTRAINT "writing_sessions_pkey" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX "writing_sessions_project_id_date_idx" ON "writing_sessions"  ("project_id", "date") `);
    await queryRunner.query(`CREATE TABLE "milestones" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "project_id" uuid NOT NULL, "title" character varying(120) NOT NULL, "target_words" integer NOT NULL, "due_date" date, "reached_on" date, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "milestones_project_id_target_words_key" UNIQUE ("project_id", "target_words"), CONSTRAINT "milestones_target_words_check" CHECK ("target_words" > 0), CONSTRAINT "milestones_pkey" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE "days_off" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL, "date" date NOT NULL, "reason" character varying(120), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "days_off_user_id_date_key" UNIQUE ("user_id", "date"), CONSTRAINT "days_off_pkey" PRIMARY KEY ("id"))`);
    await queryRunner.query(`ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "projects" ADD CONSTRAINT "projects_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "writing_sessions" ADD CONSTRAINT "writing_sessions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "milestones" ADD CONSTRAINT "milestones_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "days_off" ADD CONSTRAINT "days_off_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "days_off" DROP CONSTRAINT "days_off_user_id_fkey"`);
    await queryRunner.query(`ALTER TABLE "milestones" DROP CONSTRAINT "milestones_project_id_fkey"`);
    await queryRunner.query(`ALTER TABLE "writing_sessions" DROP CONSTRAINT "writing_sessions_project_id_fkey"`);
    await queryRunner.query(`ALTER TABLE "projects" DROP CONSTRAINT "projects_user_id_fkey"`);
    await queryRunner.query(`ALTER TABLE "auth_sessions" DROP CONSTRAINT "auth_sessions_user_id_fkey"`);
    await queryRunner.query(`DROP TABLE "days_off"`);
    await queryRunner.query(`DROP TABLE "milestones"`);
    await queryRunner.query(`DROP INDEX "public"."writing_sessions_project_id_date_idx"`);
    await queryRunner.query(`DROP TABLE "writing_sessions"`);
    await queryRunner.query(`DROP INDEX "public"."projects_user_id_status_idx"`);
    await queryRunner.query(`DROP TABLE "projects"`);
    await queryRunner.query(`DROP TYPE "public"."project_status"`);
    await queryRunner.query(`DROP TYPE "public"."project_kind"`);
    await queryRunner.query(`DROP INDEX "public"."auth_sessions_expires_at_idx"`);
    await queryRunner.query(`DROP INDEX "public"."auth_sessions_token_hash_key"`);
    await queryRunner.query(`DROP INDEX "public"."auth_sessions_user_id_idx"`);
    await queryRunner.query(`DROP TABLE "auth_sessions"`);
    await queryRunner.query(`DROP INDEX "public"."users_email_key"`);
    await queryRunner.query(`DROP TABLE "users"`);
  }
}
