set local role preon_migrator;

set local search_path = preon, pg_catalog;

create table checkpoint (
  tenant_id uuid,
  assignment_id uuid,
  assignment_activity_id uuid,
  revision integer not null check (revision > 0),
  saved_state jsonb not null,
  primary key (tenant_id, assignment_id, assignment_activity_id),
  foreign key (tenant_id, assignment_id, assignment_activity_id) references assignment_activity (tenant_id, assignment_id, id)
);

create table learning_attempt (
  tenant_id uuid,
  assignment_id uuid,
  assignment_activity_id uuid,
  id uuid default gen_random_uuid(),
  submitted_at timestamptz not null default now(),
  evidence_ref uuid not null,
  primary key (tenant_id, assignment_id, assignment_activity_id, id),
  foreign key (tenant_id, assignment_id, assignment_activity_id) references assignment_activity (tenant_id, assignment_id, id)
);

create table completion (
  tenant_id uuid,
  assignment_id uuid,
  assignment_activity_id uuid,
  completed_at timestamptz not null default now(),
  evidence_ref uuid not null,
  primary key (tenant_id, assignment_id, assignment_activity_id),
  foreign key (tenant_id, assignment_id, assignment_activity_id) references assignment_activity (tenant_id, assignment_id, id)
);

create table retraining_completion (
  tenant_id uuid,
  retraining_task_id uuid,
  completed_at timestamptz not null default now(),
  primary key (tenant_id, retraining_task_id),
  foreign key (tenant_id, retraining_task_id) references retraining_task (tenant_id, id)
);

create table tenant_audit (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  correlation_id uuid not null,
  actor_ref uuid,
  target_ref uuid,
  action text not null check (action ~ '^[a-z][a-z0-9_.]{0,63}$'),
  result text not null check (result in ('success','denied','conflict','failure')),
  occurred_at timestamptz not null default now(),
  primary key (tenant_id, id),
  foreign key (tenant_id) references tenant (id)
);

create table platform_security_event (
  id uuid default gen_random_uuid(),
  correlation_id uuid not null,
  actor_ref uuid,
  target_ref uuid,
  action text not null check (action ~ '^[a-z][a-z0-9_.]{0,63}$'),
  result text not null check (result in ('success','denied','conflict','failure')),
  occurred_at timestamptz not null default now(),
  primary key (id)
);

create table outbox (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  purpose text not null check (purpose in ('mail','scan','ai')),
  target_ref uuid not null,
  created_at timestamptz not null default now(),
  primary key (tenant_id, id),
  foreign key (tenant_id) references tenant (id),
  unique (tenant_id, id, purpose, target_ref)
);

create table job (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  outbox_id uuid not null,
  purpose text not null,
  target_ref uuid not null,
  state text not null check (state in ('pending','leased','success','failed','unknown')),
  lease_until timestamptz,
  primary key (tenant_id, id),
  foreign key (tenant_id, outbox_id, purpose, target_ref) references outbox (tenant_id, id, purpose, target_ref),
  unique (tenant_id, outbox_id)
);

create table job_attempt (
  tenant_id uuid,
  job_id uuid,
  attempt integer check (attempt > 0),
  state text not null,
  recorded_at timestamptz not null default now(),
  primary key (tenant_id, job_id, attempt),
  foreign key (tenant_id, job_id) references job (tenant_id, id)
);

create table idempotency_record (
  tenant_id uuid,
  actor_id uuid,
  command text not null,
  request_id uuid,
  request_hash bytea not null,
  result_ref uuid,
  primary key (tenant_id, actor_id, command, request_id),
  foreign key (tenant_id) references tenant (id)
);

-- Each AI lease pins an approved source version and revision. Outputs remain drafts.
alter table job add unique (tenant_id, id, purpose, target_ref);
create table ai_job_source (
  tenant_id uuid not null,
  job_id uuid not null,
  purpose text not null default 'ai' check (purpose='ai'),
  source_id uuid not null,
  source_version integer not null,
  approval_revision integer not null,
  primary key (tenant_id, job_id),
  foreign key (tenant_id, job_id, purpose, source_id) references job (tenant_id,id,purpose,target_ref),
  foreign key (tenant_id,source_id,source_version,approval_revision)
    references source_approval (tenant_id,source_id,source_version,revision)
);
create table ai_job_draft (
  tenant_id uuid not null,
  job_id uuid not null,
  draft_ref uuid not null,
  primary key (tenant_id,job_id),
  foreign key (tenant_id,job_id) references ai_job_source (tenant_id,job_id)
);
