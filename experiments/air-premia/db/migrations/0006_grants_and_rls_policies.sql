set local role preon_migrator;
set local search_path = preon, pg_catalog;

-- Explicit isolation of existing objects (also independent of PostgREST's exposed schemas).
revoke all on all tables in schema preon from public;
do $$
declare r name;
begin
  for r in select rolname from pg_roles where rolname in ('anon','authenticated','service_role')
  loop
    execute format('revoke all on schema preon, preon_private from %I', r);
    execute format('revoke all on all tables in schema preon from %I', r);
  end loop;
end $$;

-- Restrictive tenant fence composes with every permissive command/actor policy.
-- Global tables and the digest resolver below have individually enumerated exceptions.
create function preon_private.tenant_context() returns uuid
language sql stable security invoker set search_path = pg_catalog
as $$ select nullif(current_setting('preon.tenant', true), '')::uuid $$;

do $$
declare rel record;
begin
  for rel in
    select c.relname, exists (
      select from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped
    ) as tenant_scoped
    from pg_class c where c.relnamespace = 'preon'::regnamespace and c.relkind = 'r'
  loop
    execute format('alter table preon.%I enable row level security', rel.relname);
    execute format('alter table preon.%I force row level security', rel.relname);
    if rel.tenant_scoped then
      execute format('create policy tenant_fence on preon.%I as restrictive
        to preon_portal,preon_platform,preon_scan,preon_mail,preon_ai,preon_audit_writer,preon_audit_reader
        using (tenant_id = (select preon_private.tenant_context()))
        with check (tenant_id = (select preon_private.tenant_context()))', rel.relname);
    end if;
  end loop;
end $$;

grant usage on schema preon, preon_private to preon_portal, preon_platform, preon_scan, preon_mail,
  preon_ai, preon_audit_writer, preon_audit_reader;
grant execute on function preon_private.tenant_context() to preon_portal, preon_platform,
  preon_scan, preon_mail, preon_ai, preon_audit_writer, preon_audit_reader, preon_resolver;
grant usage on schema preon_private to preon_auth;
-- A NOLOGIN function owner with read rights only on the authentication projection.
grant select on app_session, identity, membership, platform_role, hire_membership to preon_resolver;
create policy resolver_read on app_session for select to preon_resolver using (true);
create policy resolver_read on identity for select to preon_resolver using (true);
create policy resolver_read on membership for select to preon_resolver using (true);
create policy resolver_read on platform_role for select to preon_resolver using (true);
create policy resolver_read on hire_membership for select to preon_resolver using (true);
set local role preon_resolver;
create function preon_private.resolve_session(digest bytea)
returns table (scope text, identity_id uuid, tenant_id uuid, membership_id uuid, member_role text,
               hire_id uuid, offer_id uuid, offer_version integer)
language sql stable security definer set search_path = pg_catalog
as $$
  select s.scope, s.identity_id, s.tenant_id, s.membership_id, m.role,
         coalesce(s.recipient_hire_id, hm.hire_id), s.offer_id, s.offer_version
  from preon.app_session s
  join preon.identity i on i.id = s.identity_id and i.status = 'active'
  left join preon.membership m on (m.tenant_id,m.id,m.identity_id) = (s.tenant_id,s.membership_id,s.identity_id)
                              and m.revoked_at is null
  left join preon.hire_membership hm on (hm.tenant_id,hm.membership_id) = (m.tenant_id,m.id)
  where s.token_digest = digest and s.revoked_at is null and s.expires_at > statement_timestamp()
    and (s.scope = 'offer' or (s.scope = 'portal' and m.id is not null)
      or (s.scope = 'platform' and exists (
        select from preon.platform_role p where p.identity_id = i.id and p.revoked_at is null)))
$$;
revoke all on function preon_private.resolve_session(bytea) from public;
grant execute on function preon_private.resolve_session(bytea) to preon_auth;

-- Only the auth capability accepts an arbitrary digest. Runtime policies resolve the
-- server-bound transaction digest and discard sessions for a different tenant.
create function preon_private.actor()
returns table (scope text, identity_id uuid, membership_id uuid, member_role text,
               hire_id uuid, offer_id uuid, offer_version integer)
language sql stable security definer set search_path = pg_catalog
as $$
  select s.scope,s.identity_id,s.membership_id,s.member_role,s.hire_id,s.offer_id,s.offer_version
  from preon_private.resolve_session(decode(nullif(current_setting('preon.session_digest',true),''),'hex')) s
  where s.tenant_id = preon_private.tenant_context() or s.scope = 'platform'
$$;
revoke all on function preon_private.actor() from public;
grant execute on function preon_private.actor() to preon_portal, preon_platform;
set local role preon_migrator;
revoke create on schema preon_private from preon_resolver;

-- Session rows, identities, privilege assignments and reviewer allocation have no
-- runtime DML grant. Later identity/command handlers need dedicated validated paths.

grant select, insert on tenant to preon_platform;
create policy platform_select on tenant for select to preon_platform
  using ((select scope = 'platform' from preon_private.actor()));
create policy platform_insert on tenant for insert to preon_platform
  with check ((select scope = 'platform' from preon_private.actor()));

grant select on tenant to preon_portal;
create policy portal_select on tenant for select to preon_portal
  using (id = (select preon_private.tenant_context()) and exists (select from preon_private.actor()));

grant select, insert on tenant_config to preon_platform;
create policy platform_select on tenant_config for select to preon_platform
  using ((select scope = 'platform' from preon_private.actor()));
create policy platform_insert on tenant_config for insert to preon_platform
  with check ((select scope = 'platform' from preon_private.actor()));

grant select on tenant_config to preon_portal;
create policy portal_select on tenant_config for select to preon_portal
  using ((select scope = 'portal' from preon_private.actor()));

grant insert on tenant_config to preon_portal;
create policy portal_insert on tenant_config for insert to preon_portal
  with check ((select member_role = 'company_admin' from preon_private.actor()));

grant select, insert on tenant_template to preon_platform;
create policy platform_select on tenant_template for select to preon_platform
  using ((select scope = 'platform' from preon_private.actor()));
create policy platform_insert on tenant_template for insert to preon_platform
  with check ((select scope = 'platform' from preon_private.actor()));

grant select on tenant_template to preon_portal;
create policy portal_select on tenant_template for select to preon_portal
  using ((select scope = 'portal' from preon_private.actor()));

grant insert on tenant_template to preon_portal;
create policy portal_insert on tenant_template for insert to preon_portal
  with check ((select member_role = 'company_admin' from preon_private.actor()));

grant insert on invite to preon_platform;
create policy platform_insert on invite for insert to preon_platform
  with check ((select scope = 'platform' from preon_private.actor()) and kind = 'company_admin');

grant insert on content to preon_platform;
create policy platform_insert on content for insert to preon_platform
  with check ((select scope = 'platform' from preon_private.actor()));

grant insert on content_version to preon_platform;
create policy platform_insert on content_version for insert to preon_platform
  with check ((select scope = 'platform' from preon_private.actor()));

grant select on hire to preon_portal;
create policy portal_select on hire for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()) or ((select member_role = 'employee' from preon_private.actor()) and id = (select hire_id from preon_private.actor())));

grant select on document_reviewer_scope to preon_portal;
create policy portal_select on document_reviewer_scope for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()) and membership_id = (select membership_id from preon_private.actor()));

grant select on document to preon_portal;
create policy portal_select on document for select to preon_portal
  using (((select member_role = 'employee' from preon_private.actor()) and hire_id = (select hire_id from preon_private.actor())) or exists (
    select from document_reviewer_scope r where (r.tenant_id,r.document_id) = (document.tenant_id,document.id)));

grant select on document_submission to preon_portal;
create policy portal_select on document_submission for select to preon_portal
  using (exists (select from document d where d.tenant_id = document_submission.tenant_id and d.id = document_submission.document_id));

grant insert on document_submission to preon_portal;
create policy portal_insert on document_submission for insert to preon_portal
  with check ((select member_role = 'employee' from preon_private.actor()) and scan_state = 'reserved' and exists (select from document d where d.tenant_id = document_submission.tenant_id and d.id = document_submission.document_id));

grant select on document_review to preon_portal;
create policy portal_select on document_review for select to preon_portal
  using (exists (select from document d where (d.tenant_id,d.id) = (document_review.tenant_id,document_review.document_id)));

grant insert on document_review to preon_portal;
create policy portal_insert on document_review for insert to preon_portal
  with check ((select member_role = 'company_admin' from preon_private.actor()) and membership_id = (select membership_id from preon_private.actor()) and exists (
    select from document d join document_submission s on s.tenant_id=d.tenant_id and s.document_id=d.id
    where (d.tenant_id,d.id,s.version)=(document_review.tenant_id,document_review.document_id,document_review.version)
      and s.scan_state = 'passed' and s.version=d.latest_received_version and s.version=d.latest_reviewable_version));

grant select on offer to preon_portal;
create policy portal_select on offer for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()) or (id = (select offer_id from preon_private.actor()) and hire_id = (select hire_id from preon_private.actor()))
    or ((select member_role = 'employee' from preon_private.actor()) and exists (select from acceptance_evidence e where e.tenant_id=offer.tenant_id and e.offer_id=offer.id)));

grant select on acceptance_evidence to preon_portal;
create policy portal_select on acceptance_evidence for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()) or ((select member_role = 'employee' from preon_private.actor()) and hire_id = (select hire_id from preon_private.actor())));

grant select on offer_version to preon_portal;
create policy portal_select on offer_version for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()) or ((offer_id,version) = (select offer_id,offer_version from preon_private.actor()))
    or ((select member_role = 'employee' from preon_private.actor()) and exists (select from acceptance_evidence e where
        (e.tenant_id,e.offer_id,e.offer_version)=(offer_version.tenant_id,offer_version.offer_id,offer_version.version))));

grant select on offer_attachment to preon_portal;
create policy portal_select on offer_attachment for select to preon_portal
  using (scan_state = 'passed' and exists (select from offer_version v where
    (v.tenant_id,v.offer_id,v.version)=(offer_attachment.tenant_id,offer_attachment.offer_id,offer_attachment.offer_version)));

grant select on ojt_catalog to preon_portal;
create policy portal_select on ojt_catalog for select to preon_portal
  using ((select scope = 'portal' from preon_private.actor()));

grant select, insert on education_source to preon_portal;
create policy portal_select on education_source for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()));
create policy portal_insert on education_source for insert to preon_portal
  with check ((select member_role = 'company_admin' from preon_private.actor()));

grant select, insert on source_approval to preon_portal;
create policy portal_select on source_approval for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()));
create policy portal_insert on source_approval for insert to preon_portal
  with check ((select member_role = 'company_admin' from preon_private.actor()));

grant select, insert on content to preon_portal;
create policy portal_select on content for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()));
create policy portal_insert on content for insert to preon_portal
  with check ((select member_role = 'company_admin' from preon_private.actor()));

grant select, insert on content_version to preon_portal;
create policy portal_select on content_version for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()));
create policy portal_insert on content_version for insert to preon_portal
  with check ((select member_role = 'company_admin' from preon_private.actor()));

grant select, insert on content_approval to preon_portal;
create policy portal_select on content_approval for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()));
create policy portal_insert on content_approval for insert to preon_portal
  with check (
    (select member_role = 'company_admin' from preon_private.actor())
    and approved_by = (select membership_id from preon_private.actor())
  );

grant select, insert on content_publication to preon_portal;
create policy portal_select on content_publication for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()));
create policy portal_insert on content_publication for insert to preon_portal
  with check ((select member_role = 'company_admin' from preon_private.actor()));

grant select, insert on tenant_ojt_content to preon_portal;
create policy portal_select on tenant_ojt_content for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()));
create policy portal_insert on tenant_ojt_content for insert to preon_portal
  with check ((select member_role = 'company_admin' from preon_private.actor()));

grant select, insert on journey to preon_portal;
create policy portal_select on journey for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()));
create policy portal_insert on journey for insert to preon_portal
  with check ((select member_role = 'company_admin' from preon_private.actor()));

-- Draft creation only; publishing is deferred to a later guarded command that validates required activities and approvals.
grant select on journey_version to preon_portal;
grant insert (tenant_id, journey_id, version, space_id, space_version) on journey_version to preon_portal;
create policy portal_select on journey_version for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()));
create policy portal_insert on journey_version for insert to preon_portal
  with check ((select member_role = 'company_admin' from preon_private.actor()) and published_at is null);

grant select, insert on journey_stage to preon_portal;
create policy portal_select on journey_stage for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()));
create policy portal_insert on journey_stage for insert to preon_portal
  with check (
    (select member_role = 'company_admin' from preon_private.actor())
    and exists (
      select from journey_version v
      where (v.tenant_id, v.journey_id, v.version) = (journey_stage.tenant_id, journey_stage.journey_id, journey_stage.journey_version)
        and v.published_at is null
    )
  );

grant select, insert on journey_activity to preon_portal;
create policy portal_select on journey_activity for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()));
create policy portal_insert on journey_activity for insert to preon_portal
  with check (
    (select member_role = 'company_admin' from preon_private.actor())
    and exists (
      select from journey_version v
      where (v.tenant_id, v.journey_id, v.version) = (journey_activity.tenant_id, journey_activity.journey_id, journey_activity.journey_version)
        and v.published_at is null
    )
  );

grant select, insert on activity_prerequisite to preon_portal;
create policy portal_select on activity_prerequisite for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()));
create policy portal_insert on activity_prerequisite for insert to preon_portal
  with check (
    (select member_role = 'company_admin' from preon_private.actor())
    and exists (
      select from journey_version v
      where (v.tenant_id, v.journey_id, v.version) = (activity_prerequisite.tenant_id, activity_prerequisite.journey_id, activity_prerequisite.journey_version)
        and v.published_at is null
    )
  );

grant select, insert on space_version to preon_portal;
create policy portal_select on space_version for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()));
create policy portal_insert on space_version for insert to preon_portal
  with check ((select member_role = 'company_admin' from preon_private.actor()));

grant select, insert on space_zone to preon_portal;
create policy portal_select on space_zone for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()));
create policy portal_insert on space_zone for insert to preon_portal
  with check ((select member_role = 'company_admin' from preon_private.actor()));

grant select, insert on space_object to preon_portal;
create policy portal_select on space_object for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()));
create policy portal_insert on space_object for insert to preon_portal
  with check ((select member_role = 'company_admin' from preon_private.actor()));

grant select, insert on space_activity_link to preon_portal;
create policy portal_select on space_activity_link for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()));
create policy portal_insert on space_activity_link for insert to preon_portal
  with check (
    (select member_role = 'company_admin' from preon_private.actor())
    and exists (
      select from journey_version v
      where (v.tenant_id, v.journey_id, v.version) = (space_activity_link.tenant_id, space_activity_link.journey_id, space_activity_link.journey_version)
        and v.published_at is null
    )
  );

grant select, insert on guide_config to preon_portal;
create policy portal_select on guide_config for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()));
create policy portal_insert on guide_config for insert to preon_portal
  with check ((select member_role = 'company_admin' from preon_private.actor()));

grant select on assignment to preon_portal;
create policy portal_select on assignment for select to preon_portal
  using ((select member_role = 'company_admin' from preon_private.actor()) or ((select member_role = 'employee' from preon_private.actor()) and hire_id = (select hire_id from preon_private.actor())));

grant select on assignment_activity to preon_portal;
create policy portal_select on assignment_activity for select to preon_portal
  using (exists (select from assignment a where (a.tenant_id,a.id)=(assignment_activity.tenant_id,assignment_activity.assignment_id)));

grant select on assignment_change to preon_portal;
create policy portal_select on assignment_change for select to preon_portal
  using (exists (select from assignment a where (a.tenant_id,a.id)=(assignment_change.tenant_id,assignment_change.assignment_id)));

grant select on assignment_notice to preon_portal;
create policy portal_select on assignment_notice for select to preon_portal
  using (exists (select from assignment a where (a.tenant_id,a.id)=(assignment_notice.tenant_id,assignment_notice.assignment_id)));

grant select on retraining_task to preon_portal;
create policy portal_select on retraining_task for select to preon_portal
  using (exists (select from assignment a where (a.tenant_id,a.id)=(retraining_task.tenant_id,retraining_task.assignment_id)));

grant select on retraining_completion to preon_portal;
create policy portal_select on retraining_completion for select to preon_portal
  using (exists (select from retraining_task r where (r.tenant_id,r.id)=(retraining_completion.tenant_id,retraining_completion.retraining_task_id)));

grant select on completion to preon_portal;
create policy portal_select on completion for select to preon_portal
  using (exists (select from assignment a where (a.tenant_id,a.id)=(completion.tenant_id,completion.assignment_id)));

grant select on learning_attempt to preon_portal;
create policy portal_select on learning_attempt for select to preon_portal
  using (exists (select from assignment a where (a.tenant_id,a.id)=(learning_attempt.tenant_id,learning_attempt.assignment_id)));

grant select on checkpoint to preon_portal;
create policy portal_select on checkpoint for select to preon_portal
  using (exists (select from assignment a where (a.tenant_id,a.id)=(checkpoint.tenant_id,checkpoint.assignment_id)));

grant insert on tenant_audit to preon_portal;
create policy portal_insert on tenant_audit for insert to preon_portal
  with check (exists (select from preon_private.actor()) and actor_ref = (select identity_id from preon_private.actor()));

grant insert on tenant_audit to preon_audit_writer;
create policy audit_writer_insert on tenant_audit for insert to preon_audit_writer
  with check (true);

grant select on tenant_audit to preon_audit_reader;
create policy audit_reader_select on tenant_audit for select to preon_audit_reader
  using (true);

grant insert on platform_security_event to preon_audit_writer;
create policy audit_writer_insert on platform_security_event for insert to preon_audit_writer
  with check (true);

grant select on platform_security_event to preon_audit_reader;
create policy audit_reader_select on platform_security_event for select to preon_audit_reader
  using (true);

grant select, insert on idempotency_record to preon_portal;
create policy portal_select on idempotency_record for select to preon_portal
  using (actor_id = (select identity_id from preon_private.actor()));
create policy portal_insert on idempotency_record for insert to preon_portal
  with check (actor_id = (select identity_id from preon_private.actor()));

-- Trusted job dispatch binds the assigned job id with transaction-local scope.
-- Workers cannot self-extend lease_until and lose access once lease_until <= statement_timestamp().

grant select on job to preon_scan;
create policy scan_select on job for select to preon_scan
  using (purpose = 'scan' and id = nullif(current_setting('preon.job',true),'')::uuid and lease_until > statement_timestamp());

grant update (state) on job to preon_scan;
create policy scan_update on job for update to preon_scan
  using (purpose = 'scan' and id = nullif(current_setting('preon.job',true),'')::uuid and lease_until > statement_timestamp())
  with check (purpose = 'scan' and id = nullif(current_setting('preon.job',true),'')::uuid and lease_until > statement_timestamp());

grant insert on job_attempt to preon_scan;
create policy scan_insert on job_attempt for insert to preon_scan
  with check (exists (select from job j where (j.tenant_id,j.id)=(job_attempt.tenant_id,job_attempt.job_id)));

grant select on outbox to preon_scan;
create policy scan_select on outbox for select to preon_scan
  using (purpose = 'scan' and exists (select from job j where (j.tenant_id,j.outbox_id)=(outbox.tenant_id,outbox.id)));

grant select on job to preon_mail;
create policy mail_select on job for select to preon_mail
  using (purpose = 'mail' and id = nullif(current_setting('preon.job',true),'')::uuid and lease_until > statement_timestamp());

grant update (state) on job to preon_mail;
create policy mail_update on job for update to preon_mail
  using (purpose = 'mail' and id = nullif(current_setting('preon.job',true),'')::uuid and lease_until > statement_timestamp())
  with check (purpose = 'mail' and id = nullif(current_setting('preon.job',true),'')::uuid and lease_until > statement_timestamp());

grant insert on job_attempt to preon_mail;
create policy mail_insert on job_attempt for insert to preon_mail
  with check (exists (select from job j where (j.tenant_id,j.id)=(job_attempt.tenant_id,job_attempt.job_id)));

grant select on outbox to preon_mail;
create policy mail_select on outbox for select to preon_mail
  using (purpose = 'mail' and exists (select from job j where (j.tenant_id,j.outbox_id)=(outbox.tenant_id,outbox.id)));

grant select on job to preon_ai;
create policy ai_select on job for select to preon_ai
  using (purpose = 'ai' and id = nullif(current_setting('preon.job',true),'')::uuid and lease_until > statement_timestamp());

grant update (state) on job to preon_ai;
create policy ai_update on job for update to preon_ai
  using (purpose = 'ai' and id = nullif(current_setting('preon.job',true),'')::uuid and lease_until > statement_timestamp())
  with check (purpose = 'ai' and id = nullif(current_setting('preon.job',true),'')::uuid and lease_until > statement_timestamp());

grant insert on job_attempt to preon_ai;
create policy ai_insert on job_attempt for insert to preon_ai
  with check (exists (select from job j where (j.tenant_id,j.id)=(job_attempt.tenant_id,job_attempt.job_id)));

grant select on outbox to preon_ai;
create policy ai_select on outbox for select to preon_ai
  using (purpose = 'ai' and exists (select from job j where (j.tenant_id,j.outbox_id)=(outbox.tenant_id,outbox.id)));

grant select (tenant_id, object_id, checksum, scan_state) on document_submission to preon_scan;
create policy scan_select on document_submission for select to preon_scan
  using (exists (select from job j where j.tenant_id=document_submission.tenant_id and j.target_ref=document_submission.object_id and j.state='leased'));

grant update (scan_state) on document_submission to preon_scan;
create policy scan_update on document_submission for update to preon_scan
  using (exists (select from job j where j.tenant_id=document_submission.tenant_id and j.target_ref=document_submission.object_id and j.state='leased'))
  with check (exists (select from job j where j.tenant_id=document_submission.tenant_id and j.target_ref=document_submission.object_id and j.state='leased'));

grant select (tenant_id, object_id, checksum, scan_state) on offer_attachment to preon_scan;
create policy scan_select on offer_attachment for select to preon_scan
  using (exists (select from job j where j.tenant_id=offer_attachment.tenant_id and j.target_ref=offer_attachment.object_id and j.state='leased'));

grant update (scan_state) on offer_attachment to preon_scan;
create policy scan_update on offer_attachment for update to preon_scan
  using (exists (select from job j where j.tenant_id=offer_attachment.tenant_id and j.target_ref=offer_attachment.object_id and j.state='leased'))
  with check (exists (select from job j where j.tenant_id=offer_attachment.tenant_id and j.target_ref=offer_attachment.object_id and j.state='leased'));
-- AI receives approved references only. No raw Storage access, approval changes or publication grants.
-- No source references are released until a dispatcher supplies a versioned per-job approval.

grant select on ai_job_source, source_approval, education_source to preon_ai;
create policy leased_input on ai_job_source for select to preon_ai using (
  exists (select from job j where j.tenant_id=ai_job_source.tenant_id and j.id=job_id and j.state='leased')
);
create policy bound_revisions on source_approval for select to preon_ai using (
  exists (select from ai_job_source b where (b.tenant_id,b.source_id,b.source_version) =
    (source_approval.tenant_id,source_approval.source_id,source_approval.source_version))
);
create policy current_education_reference on education_source for select to preon_ai using (
  classification='education' and exists (
    select from ai_job_source b join source_approval a
      on (a.tenant_id,a.source_id,a.source_version,a.revision) =
         (b.tenant_id,b.source_id,b.source_version,b.approval_revision)
    where (b.tenant_id,b.source_id,b.source_version)=(education_source.tenant_id,education_source.id,education_source.version)
      and a.revoked_at is null and a.purpose='generate_education' and a.scope='content_draft'
      and not exists (select from source_approval newer where
        (newer.tenant_id,newer.source_id,newer.source_version)=(a.tenant_id,a.source_id,a.source_version)
        and newer.revision>a.revision))
);
grant insert on ai_job_draft to preon_ai;
create policy leased_output on ai_job_draft for insert to preon_ai with check (
  exists (select from ai_job_source b join education_source e
    on (e.tenant_id,e.id,e.version)=(b.tenant_id,b.source_id,b.source_version)
    where (b.tenant_id,b.job_id)=(ai_job_draft.tenant_id,ai_job_draft.job_id))
);
