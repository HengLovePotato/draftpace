/**
 * TypeORM entities. Every column declares its database type and name explicitly, so the
 * mapping does not depend on emitted decorator metadata (scripts run through tsx/esbuild).
 * CHECK constraints are part of the entities and therefore of the generated migrations.
 */
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';
import { PROJECT_STATUSES, type ProjectStatus } from '../domain/project-status.js';

export const PROJECT_KINDS = [
  'NOVEL',
  'SHORT_STORY',
  'NONFICTION',
  'THESIS',
  'SCRIPT',
  'OTHER',
] as const;
export type ProjectKind = (typeof PROJECT_KINDS)[number];

@Entity({ name: 'users' })
@Check('users_streak_minimum_check', '"streak_minimum" BETWEEN 1 AND 100000')
export class User {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'users_pkey' })
  id: string;

  @Index('users_email_key', { unique: true })
  @Column({ type: 'varchar', length: 254 })
  email: string;

  @Column({ name: 'display_name', type: 'varchar', length: 80 })
  displayName: string;

  @Column({ name: 'password_hash', type: 'text', select: false })
  passwordHash: string;

  @Column({ type: 'varchar', length: 64, default: 'UTC' })
  timezone: string;

  @Column({ name: 'streak_minimum', type: 'integer', default: 100 })
  streakMinimum: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => Project, (p) => p.user)
  projects: Relation<Project[]>;
}

@Entity({ name: 'auth_sessions' })
export class AuthSession {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'auth_sessions_pkey' })
  id: string;

  @Index('auth_sessions_user_id_idx')
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  /** SHA-256 (hex) of the cookie token; the token itself is never stored. */
  @Index('auth_sessions_token_hash_key', { unique: true })
  @Column({ name: 'token_hash', type: 'char', length: 64 })
  tokenHash: string;

  @Index('auth_sessions_expires_at_idx')
  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'auth_sessions_user_id_fkey' })
  user: Relation<User>;
}

@Entity({ name: 'projects' })
@Index('projects_user_id_status_idx', ['userId', 'status'])
@Check('projects_target_words_check', '"target_words" BETWEEN 1 AND 10000000')
@Check(
  'projects_starting_words_check',
  '"starting_words" >= 0 AND "starting_words" < "target_words"',
)
@Check('projects_dates_check', '"deadline" >= "start_date"')
@Check('projects_writing_days_check', '"writing_days" BETWEEN 1 AND 127')
export class Project {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'projects_pkey' })
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ type: 'varchar', length: 120 })
  title: string;

  @Column({ type: 'enum', enum: PROJECT_KINDS, enumName: 'project_kind', default: 'NOVEL' })
  kind: ProjectKind;

  @Column({
    type: 'enum',
    enum: PROJECT_STATUSES,
    enumName: 'project_status',
    default: 'PLANNING',
  })
  status: ProjectStatus;

  /** Status to go back to when a paused project is resumed. */
  @Column({
    name: 'resume_status',
    type: 'enum',
    enum: PROJECT_STATUSES,
    enumName: 'project_status',
    nullable: true,
  })
  resumeStatus: ProjectStatus | null;

  @Column({ name: 'target_words', type: 'integer' })
  targetWords: number;

  @Column({ name: 'starting_words', type: 'integer', default: 0 })
  startingWords: number;

  @Column({ name: 'start_date', type: 'date' })
  startDate: string;

  @Column({ type: 'date' })
  deadline: string;

  /** Weekday bit mask: Mon=1, Tue=2, Wed=4, Thu=8, Fri=16, Sat=32, Sun=64. */
  @Column({ name: 'writing_days', type: 'smallint', default: 127 })
  writingDays: number;

  @Column({ type: 'varchar', length: 2000, nullable: true })
  notes: string | null;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @ManyToOne(() => User, (u) => u.projects, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'projects_user_id_fkey' })
  user: Relation<User>;

  @OneToMany(() => WritingSession, (s) => s.project)
  sessions: Relation<WritingSession[]>;

  @OneToMany(() => Milestone, (m) => m.project)
  milestones: Relation<Milestone[]>;
}

@Entity({ name: 'writing_sessions' })
@Index('writing_sessions_project_id_date_idx', ['projectId', 'date'])
@Check('writing_sessions_words_check', '"words" <> 0 AND "words" BETWEEN -100000 AND 100000')
@Check('writing_sessions_minutes_check', '"minutes" IS NULL OR "minutes" BETWEEN 1 AND 1440')
export class WritingSession {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'writing_sessions_pkey' })
  id: string;

  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  /** Calendar date in the writer's time zone. */
  @Column({ type: 'date' })
  date: string;

  /** Words added (negative when a revision cut text). */
  @Column({ type: 'integer' })
  words: number;

  @Column({ type: 'integer', nullable: true })
  minutes: number | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  note: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => Project, (p) => p.sessions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'writing_sessions_project_id_fkey' })
  project: Relation<Project>;
}

@Entity({ name: 'milestones' })
@Unique('milestones_project_id_target_words_key', ['projectId', 'targetWords'])
@Check('milestones_target_words_check', '"target_words" > 0')
export class Milestone {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'milestones_pkey' })
  id: string;

  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ type: 'varchar', length: 120 })
  title: string;

  @Column({ name: 'target_words', type: 'integer' })
  targetWords: number;

  @Column({ name: 'due_date', type: 'date', nullable: true })
  dueDate: string | null;

  /** First date the running total reached targetWords; recalculated on every session change. */
  @Column({ name: 'reached_on', type: 'date', nullable: true })
  reachedOn: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => Project, (p) => p.milestones, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'milestones_project_id_fkey' })
  project: Relation<Project>;
}

@Entity({ name: 'days_off' })
@Unique('days_off_user_id_date_key', ['userId', 'date'])
export class DayOff {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'days_off_pkey' })
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ type: 'date' })
  date: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  reason: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'days_off_user_id_fkey' })
  user: Relation<User>;
}

export const ENTITIES = [User, AuthSession, Project, WritingSession, Milestone, DayOff];
