# Memoha TDD review: verified source notes

Checked 2026-10-27. This note verifies platform and legal claims relevant to the review; it is not legal advice.

## Findings

- **RLS predicate is an authorization bypass.** In the TDD function, `user_id = SESSION_CONTEXT(UserId) OR SESSION_CONTEXT(IsAdmin) = 0` evaluates true for every row whenever the context says `IsAdmin = 0`, which is the normal-user case implied by the comment. Remove that disjunct; default-deny when identity context is missing, and do not grant application principals policy-management or broad admin rights. Microsoft's middle-tier example uses equality against the per-user ID stored in `SESSION_CONTEXT`; its RLS policy binds predicates table-by-table and can block writes for the wrong tenant. The TDD only binds a policy to `Relatives`, leaving other tenant tables unprotected.
  - [Microsoft: Row-Level Security](https://learn.microsoft.com/en-us/sql/relational-databases/security/row-level-security?view=sql-server-ver17)
  - [Microsoft: SQL Server security best practices](https://learn.microsoft.com/en-us/sql/relational-databases/security/sql-server-security-best-practices?view=sql-server-ver17)

- **Prisma runbook and DDL are two disconnected schema sources.** `prisma db push` applies a Prisma schema; Prisma Migrate keeps a Prisma schema and generated/customized SQL migration history. The TDD supplies hand-written T-SQL but the repository tree omits `prisma/schema.prisma` and a migration directory; Compose does not run `init-db.sql`; `db push` cannot execute that supplied DDL. Choose one authoritative schema and initialize the database before applying it. For production, specify reviewed migrations rather than a prototype `db push` step. The TDD also omits `package.json`, `package-lock.json`, and Prisma schema while Dockerfile requires all three inputs/outputs (`npm ci`, `prisma generate`), so the displayed tree is not a buildable contract if exhaustive.
  - [Prisma ORM: SQL Server setup and caveats](https://docs.prisma.io/docs/orm/v7/core-concepts/supported-databases/sql-server)
  - [Prisma ORM: Migrate overview](https://docs.prisma.io/docs/orm/v7/prisma-migrate)

- **Node 20 is EOL.** The Dockerfile pins `node:20-alpine`; Node's release schedule marks v20 end-of-life 2026-04-30, so it is unsupported on this review date. Pin a maintained LTS major and preferably a deliberate image tag/digest policy.
  - [Node.js Release schedule](https://github.com/nodejs/Release/blob/main/schedule.json)
  - [Node.js EOL releases](https://nodejs.org/en/about/eol)

- **SQL Server Developer is not production-licensed.** Compose sets `MSSQL_PID=Developer`, while the deployment description includes internet-facing cloud production. Developer is for development, testing, and demonstration, not production. Keep it for local/demo only and specify a properly licensed production edition in the production deployment profile.
  - [Microsoft: SQL Server edition definitions](https://learn.microsoft.com/en-us/sql/sql-server/editions-and-components-of-sql-server-latest)
  - [Microsoft: SQL Server Linux containers](https://learn.microsoft.com/en-us/sql/linux/sql-server-linux-docker-container-deployment?view=sql-server-ver17)

- **Credentials and SQL Server exposure need a deployment split.** The Compose example hardcodes the SA password and an auth secret in configuration and repeats database credentials in the application connection string and health check. Replace literals with managed deployment secrets; Docker Compose supports secrets from files or host environment variables, granted only to named services. Both `1433:1433` and `3000:3000` omit host IP, so Compose binds them to all host interfaces by default; this can expose the database and bypass the depicted reverse proxy. Keep SQL Server internal to the Compose network (or bind loopback for local dev), and publish only the intended TLS ingress.
  - [Docker Compose: Secrets](https://docs.docker.com/reference/compose-file/secrets/)
  - [Docker Compose: Services and port mapping](https://docs.docker.com/reference/compose-file/services/)
  - [Docker: Publishing and exposing ports](https://docs.docker.com/get-started/docker-concepts/running-containers/publishing-ports/)

- **Using `sa` as the web application's DB principal violates least privilege.** Microsoft calls `sa` a well-known, commonly targeted account and says not to enable it unless required. The app's `DATABASE_URL` uses `sa`; create a dedicated runtime login/database user with only the permissions the web app needs. Keep schema-migration credentials separate from runtime credentials.
  - [Microsoft: Change Server Authentication Mode](https://learn.microsoft.com/en-us/sql/database-engine/configure-windows/change-server-authentication-mode?view=sql-server-2017)
  - [Microsoft: SQL Server security best practices](https://learn.microsoft.com/en-us/sql/relational-databases/security/sql-server-security-best-practices?view=sql-server-ver17)

- **The legal baseline in the TDD is stale for the review date.** Vietnam's Personal Data Protection Law 91/2025/QH15 and Decree 356/2025/NĐ-CP both took effect 2026-01-01. Rebase the stated “NĐ 13 compliance” on the current law/decree and assess the precise processing flows: Google identity/email, relationship notes/tags (which can reveal health or private-life information), reminder email, AI research/provider transfers, and any cross-border subprocessors. The user range starts at 16, so do not assume it includes children under 16; separately review any 16–17-year-old account handling and the law's definitions/representative-consent rules with Vietnamese counsel. The official aviation-agency document index states Decree 356 repeals Decree 13; official Government pages record the newer instruments' effective dates.
  - [Government: Law 91/2025/QH15](https://vanban.chinhphu.vn/?classid=1&docid=214590&pageid=27160)
  - [Government: Decree 356/2025/NĐ-CP](https://vanban.chinhphu.vn/?docid=216387&pageid=27160&typegroupid=4)
  - [Civil Aviation Authority of Vietnam: legal document index noting repeal of Decree 13](https://caa.gov.vn/van-ban/trang-18.htm)
  - [Government: Decree 13/2023/NĐ-CP historical record](https://vanban.chinhphu.vn/default.aspx?docid=207759&pageid=27160)

## Scope note

This pass validates the cited platform, licensing, runtime, container, and legal-baseline facts. It does not constitute a complete legal compliance analysis, run the Docker build, inspect a repository implementation, or verify external Shopee/AI APIs or pricing.
