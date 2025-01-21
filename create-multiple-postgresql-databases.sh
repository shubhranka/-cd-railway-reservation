#!/bin/bash
set -e
set -u

# Read the list of database names from the environment variable
IFS=',' read -r -a database_names <<< "$POSTGRES_MULTIPLE_DATABASES"

# Create each database
for db_name in "${database_names[@]}"; do
  echo "Creating database: $db_name"
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "postgres" <<-EOSQL
    CREATE DATABASE "$db_name" OWNER "$POSTGRES_USER";
EOSQL
done