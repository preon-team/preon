-- Bootstrap once per isolated PreOn database with a role allowed to create roles.
-- NOLOGIN capability roles: provision each runtime login with ONE capability only.
create role preon_migrator nologin noinherit nobypassrls;
create role preon_resolver nologin noinherit nobypassrls;
create role preon_auth nologin noinherit nobypassrls;
create role preon_portal nologin noinherit nobypassrls;
create role preon_platform nologin noinherit nobypassrls;
create role preon_scan nologin noinherit nobypassrls;
create role preon_mail nologin noinherit nobypassrls;
create role preon_ai nologin noinherit nobypassrls;
create role preon_audit_writer nologin noinherit nobypassrls;
create role preon_audit_reader nologin noinherit nobypassrls;
grant preon_migrator, preon_resolver to current_user;
create schema preon authorization preon_migrator;
create schema preon_private authorization preon_migrator;
set local role preon_migrator;
revoke all on schema preon, preon_private from public;
alter default privileges revoke execute on functions from public;
-- The resolver owns only the narrowly scoped session functions, never business tables.
grant usage on schema preon to preon_resolver;
grant usage, create on schema preon_private to preon_resolver;
