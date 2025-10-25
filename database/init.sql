-- This file is used by Docker to initialize the database
-- It simply imports the main schema file

\i /docker-entrypoint-initdb.d/schema.sql
