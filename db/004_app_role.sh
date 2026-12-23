#!/bin/bash
set -e

psql -v ON_ERROR_STOP=1 \
  --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v app_password="$SIGNALDESK_APP_PASSWORD" <<'SQL'
CREATE ROLE signaldesk_app LOGIN PASSWORD :'app_password';
GRANT CONNECT ON DATABASE signaldesk TO signaldesk_app;
GRANT USAGE ON SCHEMA public TO signaldesk_app;
GRANT SELECT, INSERT ON public.checks TO signaldesk_app;
GRANT SELECT, INSERT ON public.incidents TO signaldesk_app;
GRANT UPDATE (resolved_by_check_id) ON public.incidents TO signaldesk_app;
SQL