CREATE SCHEMA lab;
SET search_path TO lab;

CREATE TABLE members (
  tenant text NOT NULL, id integer NOT NULL, kind text NOT NULL,
  active boolean NOT NULL, revoked boolean NOT NULL DEFAULT false,
  provider_subject uuid, PRIMARY KEY (tenant, id), UNIQUE (tenant, provider_subject)
);
CREATE TABLE offers (
  tenant text NOT NULL, id integer NOT NULL, version integer NOT NULL,
  revision integer NOT NULL DEFAULT 1, recipient integer NOT NULL,
  state text NOT NULL, deadline timestamptz NOT NULL, accepted_at timestamptz,
  PRIMARY KEY (tenant, id, version),
  FOREIGN KEY (tenant, recipient) REFERENCES members
);
CREATE TABLE invites (
  tenant text NOT NULL, id integer NOT NULL, recipient integer NOT NULL,
  offer integer NOT NULL, version integer NOT NULL,
  proof text NOT NULL, expires_at timestamptz NOT NULL,
  proof_expires_at timestamptz NOT NULL, used_at timestamptz,
  PRIMARY KEY (tenant, id),
  FOREIGN KEY (tenant, recipient) REFERENCES members,
  FOREIGN KEY (tenant, offer, version) REFERENCES offers
);
CREATE TABLE sessions (
  tenant text NOT NULL, token_hash text NOT NULL, member integer NOT NULL,
  offer integer, version integer, expires_at timestamptz NOT NULL,
  PRIMARY KEY (tenant, token_hash),
  FOREIGN KEY (tenant, member) REFERENCES members,
  FOREIGN KEY (tenant, offer, version) REFERENCES offers,
  CHECK ((offer IS NULL) = (version IS NULL))
);
CREATE TABLE documents (
  tenant text NOT NULL, id integer NOT NULL, owner integer NOT NULL,
  reviewer integer NOT NULL, latest integer NOT NULL,
  PRIMARY KEY (tenant, id),
  FOREIGN KEY (tenant, owner) REFERENCES members,
  FOREIGN KEY (tenant, reviewer) REFERENCES members
);
CREATE TABLE submissions (
  tenant text NOT NULL, document integer NOT NULL, version integer NOT NULL,
  state text NOT NULL, object_ref text NOT NULL,
  PRIMARY KEY (tenant, document, version),
  FOREIGN KEY (tenant, document) REFERENCES documents
);
ALTER TABLE documents ADD FOREIGN KEY (tenant, id, latest)
  REFERENCES submissions DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE catalog (
  activity integer PRIMARY KEY CHECK (activity BETWEEN 1 AND 28),
  in_phase_one boolean NOT NULL
);
CREATE TABLE content (
  tenant text NOT NULL, activity integer REFERENCES catalog NOT NULL,
  version integer NOT NULL, state text NOT NULL, required boolean NOT NULL,
  approved_answer text NOT NULL, PRIMARY KEY (tenant, activity, version)
);
CREATE TABLE assignments (
  tenant text NOT NULL, member integer NOT NULL, activity integer NOT NULL,
  version integer NOT NULL, run integer NOT NULL DEFAULT 0,
  required boolean NOT NULL, due_at timestamptz,
  PRIMARY KEY (tenant, member, activity, run),
  FOREIGN KEY (tenant, member) REFERENCES members,
  FOREIGN KEY (tenant, activity, version) REFERENCES content,
  CHECK ((run = 0 AND due_at IS NULL) OR (run > 0 AND due_at IS NOT NULL))
);
CREATE TABLE completions (
  tenant text NOT NULL, member integer NOT NULL, activity integer NOT NULL,
  run integer NOT NULL, via text NOT NULL, completed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant, member, activity, run),
  FOREIGN KEY (tenant, member, activity, run) REFERENCES assignments
);

CREATE TABLE education_sources (
  tenant text NOT NULL, id integer NOT NULL, version integer NOT NULL,
  kind text NOT NULL, approval_scope text, excerpt_ref text NOT NULL,
  PRIMARY KEY (tenant, id)
);
CREATE TABLE jobs (
  tenant text NOT NULL, id integer GENERATED ALWAYS AS IDENTITY,
  actor integer NOT NULL, source integer NOT NULL, source_version integer NOT NULL,
  request_key text NOT NULL, state text NOT NULL DEFAULT 'queued',
  attempt integer NOT NULL DEFAULT 0, claimed_until timestamptz,
  PRIMARY KEY (tenant, id),
  UNIQUE (tenant, source, source_version, request_key),
  FOREIGN KEY (tenant, actor) REFERENCES members,
  FOREIGN KEY (tenant, source) REFERENCES education_sources
);
CREATE TABLE drafts (
  tenant text NOT NULL, job integer NOT NULL, version integer NOT NULL,
  state text NOT NULL CHECK (state = 'draft'),
  PRIMARY KEY (tenant, job), FOREIGN KEY (tenant, job) REFERENCES jobs
);
CREATE TABLE audit (
  tenant text NOT NULL, actor integer, target integer,
  action text NOT NULL, outcome text NOT NULL,
  happened_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

GRANT USAGE ON SCHEMA lab TO lab_api, lab_worker;
GRANT SELECT, UPDATE ON members TO lab_api;
GRANT SELECT ON members TO lab_worker;
GRANT SELECT, UPDATE ON invites, offers TO lab_api;
GRANT SELECT, INSERT ON sessions TO lab_api;
GRANT SELECT, UPDATE ON documents TO lab_api;
GRANT SELECT, INSERT, UPDATE ON submissions TO lab_api;
GRANT SELECT ON catalog TO lab_api;
GRANT SELECT, UPDATE ON content TO lab_api;
GRANT SELECT, INSERT ON assignments, completions TO lab_api;
GRANT SELECT ON education_sources TO lab_api, lab_worker;
GRANT SELECT, INSERT ON jobs TO lab_api;
GRANT SELECT, UPDATE ON jobs TO lab_worker;
GRANT UPDATE (approval_scope) ON education_sources TO lab_worker;
GRANT UPDATE (active) ON members TO lab_worker;
GRANT INSERT ON drafts TO lab_worker;
GRANT USAGE ON SEQUENCE jobs_id_seq TO lab_api;
GRANT INSERT ON audit TO lab_api, lab_worker;

DO $policies$
DECLARE name text;
BEGIN
  FOREACH name IN ARRAY ARRAY[
    'members', 'offers', 'invites', 'sessions', 'documents', 'submissions',
    'content', 'assignments', 'completions', 'education_sources', 'jobs', 'drafts', 'audit'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', name);
    EXECUTE format(
      'CREATE POLICY tenant_scope ON %I USING (tenant = current_setting(''preon.tenant'', true))
       WITH CHECK (tenant = current_setting(''preon.tenant'', true))', name
    );
  END LOOP;
END
$policies$;
