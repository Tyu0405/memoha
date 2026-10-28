#!/bin/sh
set -eu
MSSQL_SA_PASSWORD="$(cat /run/secrets/mssql_sa_password)"
export MSSQL_SA_PASSWORD
exec "$@"
