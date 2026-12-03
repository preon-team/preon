set local role preon_migrator;

set local search_path = preon, pg_catalog;

create table space_version (
  tenant_id uuid,
  space_id uuid,
  version integer check (version > 0),
  name text not null,
  primary key (tenant_id, space_id, version),
  foreign key (tenant_id) references tenant (id)
);

create table space_zone (
  tenant_id uuid,
  space_id uuid,
  space_version integer not null,
  id uuid default gen_random_uuid(),
  name text not null,
  primary key (tenant_id, space_id, space_version, id),
  foreign key (tenant_id, space_id, space_version) references space_version (tenant_id, space_id, version)
);

create table space_object (
  tenant_id uuid,
  space_id uuid,
  space_version integer not null,
  id uuid default gen_random_uuid(),
  zone_id uuid not null,
  name text not null,
  primary key (tenant_id, space_id, space_version, id),
  foreign key (tenant_id, space_id, space_version, zone_id) references space_zone (tenant_id, space_id, space_version, id)
);

create table guide_config (
  tenant_id uuid,
  space_id uuid,
  space_version integer not null,
  config jsonb not null,
  primary key (tenant_id, space_id, space_version),
  foreign key (tenant_id, space_id, space_version) references space_version (tenant_id, space_id, version)
);

create table journey (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  title text not null,
  primary key (tenant_id, id),
  foreign key (tenant_id) references tenant (id)
);

create table journey_version (
  tenant_id uuid,
  journey_id uuid,
  version integer check (version > 0),
  published_at timestamptz,
  space_id uuid,
  space_version integer,
  primary key (tenant_id, journey_id, version),
  foreign key (tenant_id, journey_id) references journey (tenant_id, id),
  foreign key (tenant_id, space_id, space_version) references space_version (tenant_id, space_id, version),
  check ((space_id is null) = (space_version is null)),
  unique (tenant_id, journey_id, version, space_id, space_version)
);

create table journey_stage (
  tenant_id uuid,
  journey_id uuid,
  journey_version integer not null,
  id uuid default gen_random_uuid(),
  title text not null,
  primary key (tenant_id, journey_id, journey_version, id),
  foreign key (tenant_id, journey_id, journey_version) references journey_version (tenant_id, journey_id, version)
);

create table journey_activity (
  tenant_id uuid,
  journey_id uuid,
  journey_version integer not null,
  activity_id uuid,
  stage_id uuid not null,
  required boolean not null,
  release_rule text not null,
  completion_rule text not null,
  content_id uuid,
  content_version integer,
  ojt_code text,
  primary key (tenant_id, journey_id, journey_version, activity_id),
  foreign key (tenant_id, journey_id, journey_version, stage_id) references journey_stage (tenant_id, journey_id, journey_version, id),
  foreign key (tenant_id, content_id, content_version) references content_version (tenant_id, content_id, version),
  foreign key (tenant_id, ojt_code, content_id, content_version) references tenant_ojt_content (tenant_id, ojt_code, content_id, content_version),
  check ((content_id is null) = (content_version is null)),
  check (ojt_code is null or (content_id is not null and ojt_code in ('OJT-01','OJT-16','OJT-27')))
);

create table activity_prerequisite (
  tenant_id uuid,
  journey_id uuid,
  journey_version integer not null,
  activity_id uuid,
  prerequisite_id uuid,
  primary key (tenant_id, journey_id, journey_version, activity_id, prerequisite_id),
  foreign key (tenant_id, journey_id, journey_version, activity_id) references journey_activity (tenant_id, journey_id, journey_version, activity_id),
  foreign key (tenant_id, journey_id, journey_version, prerequisite_id) references journey_activity (tenant_id, journey_id, journey_version, activity_id),
  check (activity_id <> prerequisite_id)
);

create table space_activity_link (
  tenant_id uuid,
  space_id uuid,
  space_version integer not null,
  object_id uuid,
  journey_id uuid,
  journey_version integer not null,
  activity_id uuid,
  primary key (tenant_id, space_id, space_version, object_id, journey_id, journey_version, activity_id),
  foreign key (tenant_id, journey_id, journey_version, activity_id) references journey_activity (tenant_id, journey_id, journey_version, activity_id),
  foreign key (tenant_id, space_id, space_version, object_id) references space_object (tenant_id, space_id, space_version, id),
  foreign key (tenant_id, journey_id, journey_version, space_id, space_version) references journey_version (tenant_id, journey_id, version, space_id, space_version)
);

create table assignment (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  hire_id uuid not null,
  activation_id uuid not null,
  journey_id uuid not null,
  journey_version integer not null,
  config_version integer not null,
  primary key (tenant_id, id),
  foreign key (tenant_id, journey_id, journey_version) references journey_version (tenant_id, journey_id, version),
  foreign key (tenant_id, config_version) references tenant_config (tenant_id, version),
  foreign key (tenant_id, activation_id, hire_id) references activation (tenant_id, id, hire_id),
  unique (tenant_id, activation_id),
  unique (tenant_id, id, journey_id, journey_version)
);

create table assignment_activity (
  tenant_id uuid,
  assignment_id uuid,
  id uuid default gen_random_uuid(),
  journey_id uuid not null,
  journey_version integer not null,
  activity_id uuid not null,
  required boolean not null,
  primary key (tenant_id, assignment_id, id),
  foreign key (tenant_id, assignment_id, journey_id, journey_version) references assignment (tenant_id, id, journey_id, journey_version),
  foreign key (tenant_id, journey_id, journey_version, activity_id) references journey_activity (tenant_id, journey_id, journey_version, activity_id),
  unique (tenant_id, assignment_id, activity_id)
);

create table assignment_change (
  tenant_id uuid,
  assignment_id uuid,
  id uuid default gen_random_uuid(),
  reason text not null,
  previous_version integer not null,
  next_version integer not null,
  journey_id uuid not null,
  primary key (tenant_id, assignment_id, id),
  foreign key (tenant_id, assignment_id) references assignment (tenant_id, id),
  foreign key (tenant_id, journey_id, previous_version) references journey_version (tenant_id, journey_id, version),
  foreign key (tenant_id, journey_id, next_version) references journey_version (tenant_id, journey_id, version)
);

create table retraining_task (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  assignment_id uuid not null,
  content_id uuid not null,
  content_version integer not null,
  due_at timestamptz not null,
  primary key (tenant_id, id),
  foreign key (tenant_id, assignment_id) references assignment (tenant_id, id),
  foreign key (tenant_id, content_id, content_version) references content_publication (tenant_id, content_id, content_version)
);

create table assignment_notice (
  tenant_id uuid,
  assignment_id uuid,
  id uuid default gen_random_uuid(),
  kind text not null,
  opened_at timestamptz,
  primary key (tenant_id, assignment_id, id),
  foreign key (tenant_id, assignment_id) references assignment (tenant_id, id)
);
