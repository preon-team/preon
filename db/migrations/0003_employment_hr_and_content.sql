set local role preon_migrator;

set local search_path = preon, pg_catalog;

create table hire (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  lifecycle_status text not null,
  contact_ref uuid,
  primary key (tenant_id, id),
  foreign key (tenant_id) references tenant (id)
);

create table hire_membership (
  tenant_id uuid,
  hire_id uuid,
  membership_id uuid not null,
  primary key (tenant_id, hire_id),
  foreign key (tenant_id, hire_id) references hire (tenant_id, id),
  foreign key (tenant_id, membership_id) references membership (tenant_id, id),
  unique (tenant_id, membership_id)
);

create table hire_match_case (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  hire_id uuid not null,
  candidate_hire_id uuid not null,
  decision_ref uuid,
  primary key (tenant_id, id),
  foreign key (tenant_id, hire_id) references hire (tenant_id, id),
  foreign key (tenant_id, candidate_hire_id) references hire (tenant_id, id),
  check (hire_id <> candidate_hire_id)
);

create table offer (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  hire_id uuid not null,
  current_version integer,
  revision integer not null default 1 check (revision > 0),
  primary key (tenant_id, id),
  foreign key (tenant_id, hire_id) references hire (tenant_id, id),
  unique (tenant_id, id, hire_id)
);

create table offer_version (
  tenant_id uuid,
  offer_id uuid,
  version integer check (version > 0),
  hire_id uuid not null,
  terms_ref uuid not null,
  reply_deadline timestamptz not null,
  primary key (tenant_id, offer_id, version),
  foreign key (tenant_id, offer_id, hire_id) references offer (tenant_id, id, hire_id),
  unique (tenant_id, offer_id, version, hire_id)
);

create table offer_attachment (
  tenant_id uuid,
  offer_id uuid,
  offer_version integer,
  id uuid default gen_random_uuid(),
  object_id uuid not null unique,
  checksum text not null,
  scan_state text not null check (scan_state in ('reserved','received','passed','failed','quarantined')),
  primary key (tenant_id, offer_id, offer_version, id),
  foreign key (tenant_id, offer_id, offer_version) references offer_version (tenant_id, offer_id, version)
);

create table offer_event (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  offer_id uuid not null,
  offer_version integer not null,
  kind text not null,
  occurred_at timestamptz not null default now(),
  primary key (tenant_id, id),
  foreign key (tenant_id, offer_id, offer_version) references offer_version (tenant_id, offer_id, version)
);

create table acceptance_evidence (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  hire_id uuid not null,
  source text not null,
  offer_id uuid,
  offer_version integer,
  confirmed_by uuid,
  confirmed_at timestamptz not null,
  primary key (tenant_id, id),
  foreign key (tenant_id, hire_id) references hire (tenant_id, id),
  foreign key (tenant_id, confirmed_by) references membership (tenant_id, id),
  foreign key (tenant_id, offer_id, offer_version, hire_id) references offer_version (tenant_id, offer_id, version, hire_id),
  check ((source = 'internal' and offer_id is not null and offer_version is not null) or (source = 'external' and offer_id is null and offer_version is null and confirmed_by is not null)),
  unique (tenant_id, offer_id),
  unique (tenant_id, id, hire_id)
);

create table activation (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  hire_id uuid not null,
  acceptance_evidence_id uuid not null,
  activated_at timestamptz not null,
  primary key (tenant_id, id),
  foreign key (tenant_id, acceptance_evidence_id, hire_id) references acceptance_evidence (tenant_id, id, hire_id),
  unique (tenant_id, id, hire_id),
  unique (tenant_id, acceptance_evidence_id)
);

create table checklist_item (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  title text not null,
  primary key (tenant_id, id),
  foreign key (tenant_id) references tenant (id)
);

create table checklist_result (
  tenant_id uuid,
  hire_id uuid,
  item_id uuid,
  completed_at timestamptz not null,
  primary key (tenant_id, hire_id, item_id),
  foreign key (tenant_id, hire_id) references hire (tenant_id, id),
  foreign key (tenant_id, item_id) references checklist_item (tenant_id, id)
);

create table document_requirement (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  required boolean not null,
  deadline_rule text,
  retention_policy_ref uuid,
  status text not null,
  primary key (tenant_id, id),
  foreign key (tenant_id) references tenant (id)
);

create table document (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  hire_id uuid not null,
  requirement_id uuid not null,
  latest_received_version integer,
  latest_reviewable_version integer,
  latest_approved_version integer,
  primary key (tenant_id, id),
  foreign key (tenant_id, hire_id) references hire (tenant_id, id),
  foreign key (tenant_id, requirement_id) references document_requirement (tenant_id, id),
  check (latest_reviewable_version is null or (latest_received_version is not null and latest_reviewable_version <= latest_received_version)),
  check (latest_approved_version is null or (latest_reviewable_version is not null and latest_approved_version <= latest_reviewable_version))
);

create table document_submission (
  tenant_id uuid,
  document_id uuid,
  version integer check (version > 0),
  object_id uuid not null unique,
  checksum text not null,
  scan_state text not null check (scan_state in ('reserved','received','passed','failed','quarantined')),
  primary key (tenant_id, document_id, version),
  foreign key (tenant_id, document_id) references document (tenant_id, id)
);

create table document_reviewer_scope (
  tenant_id uuid,
  document_id uuid,
  membership_id uuid,
  primary key (tenant_id, document_id, membership_id),
  foreign key (tenant_id, document_id) references document (tenant_id, id),
  foreign key (tenant_id, membership_id) references membership (tenant_id, id)
);

create table document_review (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  document_id uuid not null,
  version integer not null check (version > 0),
  membership_id uuid not null,
  outcome text not null check (outcome in ('approved','changes_requested')),
  primary key (tenant_id, id),
  foreign key (tenant_id, document_id, version) references document_submission (tenant_id, document_id, version),
  foreign key (tenant_id, membership_id) references membership (tenant_id, id)
);

create table resubmit_notice (
  tenant_id uuid,
  document_id uuid,
  failed_submission_version integer,
  notice_id uuid not null default gen_random_uuid() unique,
  primary key (tenant_id, document_id, failed_submission_version),
  foreign key (tenant_id, document_id, failed_submission_version) references document_submission (tenant_id, document_id, version)
);

create table contract_link (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  hire_id uuid not null,
  external_ref uuid not null,
  primary key (tenant_id, id),
  foreign key (tenant_id, hire_id) references hire (tenant_id, id)
);

create table contract_confirmation (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  link_id uuid not null,
  confirmed_by uuid not null,
  confirmed_at timestamptz not null,
  primary key (tenant_id, id),
  foreign key (tenant_id, link_id) references contract_link (tenant_id, id),
  foreign key (tenant_id, confirmed_by) references membership (tenant_id, id),
  unique (tenant_id, link_id)
);

create table education_source (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  version integer check (version > 0),
  classification text not null,
  object_ref uuid not null,
  primary key (tenant_id, id, version),
  foreign key (tenant_id) references tenant (id)
);

create table source_approval (
  tenant_id uuid,
  source_id uuid,
  source_version integer,
  revision integer check (revision > 0),
  purpose text not null,
  scope text not null,
  revoked_at timestamptz,
  primary key (tenant_id, source_id, source_version, revision),
  foreign key (tenant_id, source_id, source_version) references education_source (tenant_id, id, version)
);

create table content (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  title text not null,
  primary key (tenant_id, id),
  foreign key (tenant_id) references tenant (id)
);

create table content_version (
  tenant_id uuid,
  content_id uuid,
  version integer check (version > 0),
  kind text not null check (kind in ('A','B','C')),
  draft_ref uuid not null,
  primary key (tenant_id, content_id, version),
  foreign key (tenant_id, content_id) references content (tenant_id, id)
);

create table content_approval (
  tenant_id uuid,
  content_id uuid,
  content_version integer,
  approved_by uuid not null,
  approved_at timestamptz not null,
  primary key (tenant_id, content_id, content_version),
  foreign key (tenant_id, content_id, content_version) references content_version (tenant_id, content_id, version),
  foreign key (tenant_id, approved_by) references membership (tenant_id, id)
);

create table content_publication (
  tenant_id uuid,
  content_id uuid,
  content_version integer,
  published_at timestamptz not null,
  primary key (tenant_id, content_id, content_version),
  foreign key (tenant_id, content_id, content_version) references content_approval (tenant_id, content_id, content_version)
);

create table ojt_catalog (
  code text check (code ~ '^OJT-(0[1-9]|1[0-9]|2[0-8])$'),
  primary key (code)
);

create table tenant_ojt_content (
  tenant_id uuid,
  ojt_code text,
  content_id uuid,
  content_version integer,
  primary key (tenant_id, ojt_code, content_id, content_version),
  foreign key (ojt_code) references ojt_catalog (code),
  foreign key (tenant_id, content_id, content_version) references content_version (tenant_id, content_id, version)
);

insert into ojt_catalog (code)
select 'OJT-' || lpad(n::text, 2, '0') from generate_series(1, 28) n;

alter table offer add foreign key (tenant_id,id,current_version)
  references offer_version (tenant_id,offer_id,version);
alter table app_session add foreign key (tenant_id,offer_id,offer_version,recipient_hire_id)
  references offer_version (tenant_id,offer_id,version,hire_id);
alter table document add foreign key (tenant_id,id,latest_received_version)
  references document_submission (tenant_id,document_id,version);
alter table document add foreign key (tenant_id,id,latest_reviewable_version)
  references document_submission (tenant_id,document_id,version);
alter table document add foreign key (tenant_id,id,latest_approved_version)
  references document_submission (tenant_id,document_id,version);
