set local role preon_migrator;

set local search_path = preon, pg_catalog;

create table tenant (
  id uuid default gen_random_uuid(),
  slug text not null unique,
  status text not null check (status in ('active','inactive')),
  primary key (id)
);

create table tenant_config (
  tenant_id uuid,
  version integer check (version > 0),
  brand jsonb not null,
  enabled_modules text[] not null,
  primary key (tenant_id, version),
  foreign key (tenant_id) references tenant (id)
);

create table tenant_template (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  name text not null,
  primary key (tenant_id, id),
  foreign key (tenant_id) references tenant (id)
);

create table identity (
  id uuid default gen_random_uuid(),
  issuer text not null,
  subject text not null,
  status text not null check (status in ('active','inactive')),
  primary key (id),
  unique (issuer, subject)
);

create table membership (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  identity_id uuid not null,
  role text not null check (role in ('employee','company_admin')),
  revoked_at timestamptz,
  primary key (tenant_id, id),
  foreign key (tenant_id) references tenant (id),
  foreign key (identity_id) references identity (id),
  unique (tenant_id, id, identity_id)
);

create table platform_role (
  identity_id uuid,
  revoked_at timestamptz,
  primary key (identity_id),
  foreign key (identity_id) references identity (id)
);

create table invite (
  tenant_id uuid,
  id uuid default gen_random_uuid(),
  kind text not null check (kind in ('employee','company_admin')),
  target_ref uuid not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  primary key (tenant_id, id),
  foreign key (tenant_id) references tenant (id)
);

create table app_session (
  token_digest bytea check (octet_length(token_digest) = 32),
  scope text not null,
  identity_id uuid not null,
  tenant_id uuid,
  membership_id uuid,
  recipient_hire_id uuid,
  offer_id uuid,
  offer_version integer,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  primary key (token_digest),
  foreign key (identity_id) references identity (id),
  foreign key (tenant_id) references tenant (id),
  foreign key (tenant_id, membership_id, identity_id) references membership (tenant_id, id, identity_id),
  check (
    (scope = 'platform' and tenant_id is null and membership_id is null and recipient_hire_id is null and offer_id is null and offer_version is null)
    or (scope = 'portal' and tenant_id is not null and membership_id is not null and recipient_hire_id is null and offer_id is null and offer_version is null)
    or (scope = 'offer' and tenant_id is not null and membership_id is null and recipient_hire_id is not null and offer_id is not null and offer_version is not null)
  )
);
create unique index membership_active_identity on membership (tenant_id, identity_id) where revoked_at is null;
