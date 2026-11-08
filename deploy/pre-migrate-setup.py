import subprocess, os

secrets_dir = '/srv/memoha/secrets'

def read_sec(name):
    with open(os.path.join(secrets_dir, name), 'r', encoding='utf-8') as f:
        return f.read().strip()

sa_pass = read_sec('mssql_sa_password')
migrator_pass = read_sec('db_migrator_password')
auth_pass = read_sec('db_auth_password')
runtime_pass = read_sec('db_runtime_password')
worker_pass = read_sec('db_worker_password')

sql = f"""
IF DB_ID(N'memoha') IS NULL
BEGIN
    CREATE DATABASE memoha;
END;

IF SUSER_ID(N'app_migrator') IS NULL
BEGIN
    CREATE LOGIN app_migrator WITH PASSWORD=N'{migrator_pass}', CHECK_POLICY=ON;
END
ELSE
BEGIN
    ALTER LOGIN app_migrator WITH PASSWORD=N'{migrator_pass}';
END;

IF SUSER_ID(N'app_auth') IS NULL
BEGIN
    CREATE LOGIN app_auth WITH PASSWORD=N'{auth_pass}', CHECK_POLICY=ON;
END
ELSE
BEGIN
    ALTER LOGIN app_auth WITH PASSWORD=N'{auth_pass}';
END;

IF SUSER_ID(N'app_runtime') IS NULL
BEGIN
    CREATE LOGIN app_runtime WITH PASSWORD=N'{runtime_pass}', CHECK_POLICY=ON;
END
ELSE
BEGIN
    ALTER LOGIN app_runtime WITH PASSWORD=N'{runtime_pass}';
END;

IF SUSER_ID(N'app_worker') IS NULL
BEGIN
    CREATE LOGIN app_worker WITH PASSWORD=N'{worker_pass}', CHECK_POLICY=ON;
END
ELSE
BEGIN
    ALTER LOGIN app_worker WITH PASSWORD=N'{worker_pass}';
END;
"""

cmd = [
    'docker', 'compose', '-f', 'compose.prod.yml', '-f', 'compose.ec2.yml', '--env-file', '.env.production',
    'exec', '-T', 'db',
    '/opt/mssql-tools18/bin/sqlcmd', '-S', 'localhost', '-U', 'sa', '-P', sa_pass, '-C', '-b', '-Q', sql
]
res = subprocess.run(cmd, cwd='/srv/memoha', capture_output=True, text=True)
if res.returncode != 0:
    print('Failed setting up master logins:', res.stderr)
    exit(1)
print('Master logins and DB memoha created successfully.')

sql_memoha = """
IF USER_ID(N'app_migrator') IS NULL
BEGIN
    CREATE USER app_migrator FOR LOGIN app_migrator;
END;
ALTER ROLE db_owner ADD MEMBER app_migrator;
"""
cmd2 = [
    'docker', 'compose', '-f', 'compose.prod.yml', '-f', 'compose.ec2.yml', '--env-file', '.env.production',
    'exec', '-T', 'db',
    '/opt/mssql-tools18/bin/sqlcmd', '-S', 'localhost', '-U', 'sa', '-P', sa_pass, '-d', 'memoha', '-C', '-b', '-Q', sql_memoha
]
res2 = subprocess.run(cmd2, cwd='/srv/memoha', capture_output=True, text=True)
if res2.returncode != 0:
    print('Failed setting up app_migrator user in memoha:', res2.stderr)
    exit(1)
print('app_migrator user configured in DB memoha successfully.')