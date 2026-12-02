#!/bin/sh
# Runs once, when the PostgreSQL container starts with an empty data volume. Creates the
# three roles from docs/system-design/database.md section 1.1 and the jagabox database:
#   jagabox_owner    owns the schema, no login
#   jagabox_migrate  migrations only (MIGRATION_DATABASE_URL), switches to the owner role
#   jagabox_app      the running API (DATABASE_URL), no DDL
# Passwords come from the container environment and are passed to psql as variables.
set -eu

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres \
  -v migrate_password="$JAGABOX_MIGRATE_PASSWORD" \
  -v app_password="$JAGABOX_APP_PASSWORD" <<'SQL'
CREATE ROLE jagabox_owner NOLOGIN;
CREATE ROLE jagabox_migrate LOGIN NOINHERIT PASSWORD :'migrate_password';
CREATE ROLE jagabox_app LOGIN PASSWORD :'app_password';
GRANT jagabox_owner TO jagabox_migrate WITH INHERIT FALSE, SET TRUE;

CREATE DATABASE jagabox OWNER jagabox_owner;
ALTER ROLE jagabox_migrate IN DATABASE jagabox SET role = 'jagabox_owner';

\connect jagabox
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO jagabox_app;
ALTER DEFAULT PRIVILEGES FOR ROLE jagabox_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO jagabox_app;
ALTER DEFAULT PRIVILEGES FOR ROLE jagabox_owner IN SCHEMA public
  GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO jagabox_app;
SQL
