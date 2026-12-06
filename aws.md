# TASK: Prepare Catalogify production Docker images for AWS ECS

## 1. Project context

You are working on **Catalogify**, a backend application developed using Symfony, PHP and MySQL.

GitHub repository:
https://github.com/pawgawgthb/catalogify

The application is being prepared for deployment to Amazon Web Services.

Technology stack:

- PHP 8.5
- Symfony 8.x
- MySQL
- Doctrine ORM
- Doctrine Migrations
- Symfony Security
- JWT authentication (LexikJWTAuthenticationBundle)
- Symfony Messenger
- Nginx
- PHP-FPM
- Docker / Docker Compose
- Supervisor
- FFmpeg
- PHPUnit
- PHPStan
- PHP CS Fixer

The repository already contains a Docker-based development environment.

Your responsibility is to analyze the actual repository and implement production-ready Docker images without breaking the existing development environment.

**Important:** The technology stack above describes the project context. Inspect the actual repository before making implementation decisions. Do not assume that every mentioned component is currently used or configured.

---

## 2. AWS infrastructure context

The target deployment architecture is:

```text
                      INTERNET
                         |
                         v
                    CloudFront
                         |
                         v
                        ALB
                         |
                         v
                    ECS Cluster
                         |
              EC2 Auto Scaling Group
                         |
                +--------+--------+
                |                 |
                v                 v
           Nginx Container   PHP Container
                |                 |
                +--------+--------+
                         |
                         v
                    Symfony API
                         |
                         v
                    Amazon RDS
                      MySQL
```

### AWS resources already created

Region:

`eu-north-1` (Stockholm)

VPC:

`catalogify-vpc`

VPC CIDR:

`10.0.0.0/16`

Network infrastructure:

- 2 public subnets
- 2 private application subnets
- 2 private database subnets
- Internet Gateway
- No NAT Gateway currently configured

Security Groups:

**catalogify-alb-sg**
- Inbound HTTP 80 from the internet, temporarily for testing.

**catalogify-ecs-sg**
- Inbound HTTP 80 from catalogify-alb-sg.

**catalogify-rds-sg**
- Inbound MySQL 3306 from catalogify-ecs-sg.

Database:

- Service: Amazon RDS
- Identifier: `catalogify-db`
- Engine: MySQL 8.4
- Instance: db.t4g.micro
- Deployment: Single-AZ
- Public access: Disabled
- DB Subnet Group: `catalogify-db-subnet-group`
- Status: Available

Amazon ECR repositories:

```text
catalogify-php
catalogify-nginx
```

Configuration:

- Private repositories
- Immutable image tags
- AES-256 encryption

The repositories exist but do not yet contain production application images.

### AWS resources not yet created

- ECS Cluster
- ECS Task Definition
- ECS Service
- EC2 Launch Template
- EC2 Auto Scaling Group
- ECS Capacity Provider
- Application Load Balancer
- CloudFront Distribution
- CI/CD deployment pipeline

**Do not create or modify AWS resources as part of this task.**

The current task is limited to preparing the application for container deployment.

---

## 3. Deployment requirements

The application will run on:

**Amazon ECS using the EC2 launch type and `awsvpc` network mode.**

A single ECS Task will contain two containers:

```text
ECS TASK: catalogify-api
|
|-- nginx
|   |
|   |-- HTTP :80
|   |-- Production Nginx configuration
|   |-- Symfony public assets
|
|-- php
    |
    |-- PHP 8.5 FPM
    |-- Symfony application
    |-- Composer dependencies
    |-- PHP extensions
    |-- FFmpeg (if required by application)
```

Both containers will belong to the same ECS task.

With `awsvpc` network mode, containers within the same task can communicate using localhost.

Therefore, the production Nginx configuration should use:

```nginx
fastcgi_pass 127.0.0.1:9000;
```

This configuration must not break the existing Docker Compose development environment, where communication may use:

```nginx
fastcgi_pass php:9000;
```

Production images must be self-contained.

They must not require bind mounts containing application source code.

---

# 4. Your task

Implement production-ready Docker support for deployment to AWS ECS.

Suggested commit:

`build(docker): prepare production images for AWS ECS`

Complete this task in the following phases.

## PHASE 1 — Repository analysis

Before modifying any files, inspect:

```text
composer.json
composer.lock
docker-compose.yaml
docker/php/Dockerfile
docker/nginx/default.conf
docker/supervisor/
.dockerignore
.gitignore
.env
.env.dev
config/
public/
src/
migrations/
```

Inspect only files that actually exist.

Verify:

1. Actual PHP and Symfony versions.
2. Required PHP extensions.
3. Whether FFmpeg is required at runtime.
4. Composer installation process.
5. Current development Docker configuration.
6. Nginx configuration.
7. PHP-FPM configuration.
8. How Symfony environment variables are loaded.
9. JWT authentication configuration.
10. Location and handling of JWT private/public keys.
11. Doctrine database configuration.
12. Messenger transports and worker processes.
13. Filesystem permissions and writable directories.
14. Whether `public/index.php` is tracked by Git.
15. Whether required PHP configuration files exist.
16. Whether Composer scripts execute commands requiring runtime environment variables.
17. Whether application code writes persistent data to the container filesystem.

Determine whether the current Dockerfile and development configuration can be safely reused.

**Do not modify existing development behavior unnecessarily.**

Before implementation, provide a short analysis containing:

- Current Docker architecture.
- Identified problems.
- Proposed changes.
- Files that will be added or modified.
- Any compatibility or security concerns.

Then proceed with implementation.

---

# 5. PHASE 2 — Production PHP Dockerfile

Create:

```text
docker/php/Dockerfile.prod
```

Requirements:

### Base image

Use PHP 8.5 FPM with Alpine Linux unless the repository reveals a technical reason not to.

Example:

```dockerfile
FROM php:8.5-fpm-alpine
```

### Multi-stage build

Use a multi-stage Docker build when appropriate.

Separate dependency installation and build-time tooling from the final runtime image.

The final image should contain:

- PHP runtime.
- Required PHP extensions.
- Symfony application code.
- Production Composer dependencies.
- Required runtime binaries.
- Production PHP configuration.

### Composer

Install dependencies using production settings:

```bash
composer install \
  --no-dev \
  --prefer-dist \
  --no-interaction \
  --optimize-autoloader
```

Do not include unnecessary development dependencies in the runtime image.

Ensure the Composer installation is reproducible using composer.lock.

Handle Composer scripts safely.

Do not require production secrets during the Docker build.

### PHP extensions

Determine the required extensions from composer.json and application configuration.

Do not blindly copy all development dependencies.

Preserve required functionality such as:

- PDO MySQL
- Intl
- ZIP
- OPcache
- Other extensions actually required by Catalogify

Do not install Xdebug in the production image.

### PHP configuration

Create a production configuration if necessary:

```text
docker/php/php.prod.ini
```

Configure:

- OPcache
- Production error reporting
- Error logging to stderr
- Memory limits appropriate for an initial ECS deployment
- Upload limits based on existing application requirements

Do not enable display_errors in production.

### Symfony runtime

Ensure:

```text
APP_ENV=prod
APP_DEBUG=0
```

These values may be configured through ECS environment variables.

Do not hardcode:

- DATABASE_URL
- APP_SECRET
- JWT private keys
- JWT passphrases
- Database passwords
- AWS access keys

Production secrets must be injected at runtime.

### PHP-FPM

The container should execute PHP-FPM as its primary process.

Use an appropriate foreground command:

```text
php-fpm -F
```

Ensure PHP-FPM is accessible to Nginx on port 9000 inside the ECS task.

Keep PHP-FPM inaccessible directly from the public internet.

### Filesystem

Ensure required directories exist and are writable:

```text
var/cache
var/log
```

Use correct ownership and permissions.

Avoid unnecessarily running the application as root.

Verify the final runtime user can start PHP-FPM and write to required directories.

Do not store permanent application data in the container filesystem.

### Health checks

Implement a meaningful container health check if possible.

Do not use `php -v` as a readiness check.

A health check should verify PHP-FPM availability or the ability to process a request.

Avoid relying on unavailable binaries or external infrastructure.

---

# 6. PHASE 3 — Production Nginx

Create:

```text
docker/nginx/Dockerfile.prod
docker/nginx/default.prod.conf
```

Requirements:

1. Use an appropriate stable Nginx image.
2. Include required Symfony public files.
3. Do not expose application source files.
4. Configure PHP-FPM communication through localhost.
5. Support Symfony front-controller routing.
6. Disable access to hidden files and sensitive resources.
7. Send access logs to stdout.
8. Send error logs to stderr.
9. Avoid exposing configuration files or secrets.
10. Preserve required upload size limits.

The ECS configuration must use:

```nginx
fastcgi_pass 127.0.0.1:9000;
```

Use Symfony's `public/index.php` as the PHP entry point.

Do not enable arbitrary execution of uploaded PHP files.

### Health endpoint

Provide:

```text
GET /healthz
```

Expected response:

```text
HTTP 200
ok
```

The endpoint should be suitable for ALB health checks.

Document whether it checks only Nginx or also application readiness.

Do not create an endpoint that falsely claims the database is available.

### Static assets

Ensure the production Nginx image has access to the required files from Symfony's public directory.

Nginx and PHP images must be built from the same application revision.

Do not use a runtime bind mount to share source code between containers.

---

# 7. PHASE 4 — Production Docker Compose

Create:

```text
docker-compose.prod.yaml
```

This file is intended for local verification of production images.

Requirements:

- Use production Dockerfiles.
- Start Nginx.
- Start PHP-FPM.
- Allow the two containers to communicate using localhost.
- Provide a local MySQL instance or a clearly documented safe local testing approach.
- Use environment variables for application configuration.
- Do not embed credentials.
- Do not mount application source directories.
- Include appropriate health checks.
- Use a dedicated Docker network where necessary.

**Important ECS networking requirement:**

In AWS ECS `awsvpc` mode, containers within the same task share localhost.

Ordinary Docker Compose containers do not automatically share the same network namespace.

Configure the local production test environment so that the Nginx upstream using `127.0.0.1:9000` actually works.

You may use an appropriate Docker Compose network namespace configuration.

Do not assume that separate Compose containers can communicate over localhost without explicit configuration.

Do not connect local tests to the existing AWS RDS instance.

### Development compatibility

The existing:

```text
docker-compose.yaml
```

must remain functional.

Do not replace development Docker configuration with production configuration.

---

# 8. PHASE 5 — Docker build context

Create or update:

```text
.dockerignore
```

Exclude unnecessary files from production build contexts.

Examples:

```text
.git
.github
.idea
.vscode
tests
var/cache
var/log
.env.local
.env.*.local
node_modules
```

Review the actual repository before finalizing exclusions.

Do not accidentally exclude:

- composer.json
- composer.lock
- Symfony configuration
- public/index.php
- Required runtime assets
- Required application files

Ensure sensitive local configuration files and JWT private keys cannot enter production images.

Check whether the existing `.gitignore` excludes files needed for Docker builds.

If `public/index.php` is missing from Git, resolve the underlying issue safely.

Do not invent missing application code.

---

# 9. PHASE 6 — JWT and secrets compatibility

Catalogify uses JWT authentication.

Review the actual LexikJWTAuthenticationBundle configuration.

Verify how the application expects:

- JWT private key
- JWT public key
- JWT passphrase

The production container must support receiving secrets from AWS ECS / Secrets Manager at runtime.

Do not:

- Generate production JWT keys during image build.
- Commit private keys to Git.
- Include private keys in Docker images.
- Hardcode APP_SECRET.
- Hardcode database passwords.

If the current application requires PEM files, prepare a secure, documented runtime initialization mechanism.

Prefer a simple solution that works with ECS secret injection.

The solution must support multiple ECS tasks using the same signing keys.

Do not introduce a new AWS dependency unless necessary.

Document any required ECS environment variables and secrets.

---

# 10. PHASE 7 — Database compatibility

The target database is:

```text
Amazon RDS MySQL 8.4
```

Review Doctrine configuration and version compatibility.

Ensure the production application supports configuring:

```text
DATABASE_URL
```

through environment variables.

Do not hardcode an RDS endpoint.

Do not attempt to connect to AWS RDS during Docker builds or local tests.

### Doctrine migrations

Do not automatically execute:

```bash
php bin/console doctrine:migrations:migrate
```

during:

- Docker image build
- Every PHP container startup
- Every ECS service deployment task startup

Migrations will eventually be executed as a dedicated one-off ECS task in the deployment pipeline.

Ensure the PHP image supports running Symfony console commands.

---

# 11. PHASE 8 — ECS compatibility

Production images must be compatible with:

```text
Amazon ECS
Launch type: EC2
Network mode: awsvpc
```

Expected containers:

| Container | Port | Responsibility |
|---|---|---|
| nginx | 80 | HTTP |
| php | 9000 | PHP-FPM |

Requirements:

- No application-code bind mounts.
- No dependency on development host paths.
- Logs written to stdout/stderr.
- Clean handling of termination signals.
- Appropriate container exit behavior.
- No production secrets stored in images.
- Images can run multiple times concurrently.
- Symfony application state must not depend on one specific ECS task.

Do not implement ECS Task Definitions yet.

Do not implement Terraform yet.

Do not implement GitHub Actions yet.

The scope of this PR is Docker production readiness.

---

# 12. PHASE 9 — Validation and testing

After implementation, execute all checks possible in the local environment.

At minimum:

### Docker builds

```bash
docker build \
  -f docker/php/Dockerfile.prod \
  -t catalogify-php:test \
  .
```

```bash
docker build \
  -f docker/nginx/Dockerfile.prod \
  -t catalogify-nginx:test \
  .
```

### Production Compose

```bash
docker compose \
  -f docker-compose.prod.yaml \
  config
```

```bash
docker compose \
  -f docker-compose.prod.yaml \
  up -d --build
```

Verify:

- PHP-FPM starts successfully.
- Nginx starts successfully.
- Symfony can handle HTTP requests.
- `/healthz` returns HTTP 200.
- PHP dependencies exist in the image.
- No development source mounts are required.
- Images do not contain secrets.
- Application can connect to the local test database if database configuration permits.

### Symfony

Run the applicable existing project checks:

- PHPUnit
- PHPStan
- PHP CS Fixer check
- Symfony container validation
- Doctrine configuration validation

Use the actual project commands.

Do not invent scripts or assume commands exist.

### Security

Verify:

- Xdebug is not installed in the production image.
- Secrets are not embedded in image layers.
- Composer development dependencies are absent.
- Sensitive files are not exposed by Nginx.
- PHP errors are not displayed to clients.
- Container processes use appropriately restricted permissions.

If Docker or another required tool is unavailable, report the limitation.

Never claim tests passed unless they actually ran successfully.

---

# 13. Documentation

Create:

```text
docs/deployment/aws-ecs-docker.md
```

Include:

1. Production Docker architecture.
2. Explanation of the PHP image.
3. Explanation of the Nginx image.
4. Instructions for local production testing.
5. Required environment variables.
6. Required ECS secrets.
7. JWT key handling.
8. Container networking requirements.
9. Production build commands.
10. Known limitations.
11. Preparation for publishing images to ECR.

Provide example commands for the next deployment phase.

Use placeholders:

```text
<ACCOUNT_ID>
<AWS_REGION>
<GIT_SHA>
```

Expected AWS region:

```text
eu-north-1
```

Expected ECR repositories:

```text
catalogify-php
catalogify-nginx
```

Document an image tagging strategy based on Git commit SHA.

Do not use mutable `latest` tags for production deployments.

Do not push images to ECR as part of this task.

---

# 14. Architecture and coding guidelines

Follow these principles:

### Maintainability

- Prefer simple solutions over unnecessary abstractions.
- Reuse existing project configuration when appropriate.
- Do not introduce unnecessary infrastructure components.
- Keep development and production configuration separate.

### Security

- Never commit secrets.
- Never hardcode credentials.
- Do not expose PHP-FPM publicly.
- Prefer least-privilege execution.
- Do not store application data in ephemeral container filesystems.

### Reliability

- Use reproducible builds.
- Ensure dependencies are locked.
- Avoid requiring runtime secrets during the Docker build.
- Ensure containers can be restarted without losing persistent application data.
- Keep health checks realistic.

### Scope control

Do not modify:

- Business logic.
- API contracts.
- Doctrine entities.
- Database migrations.
- Authentication logic, unless a narrowly scoped configuration adjustment is necessary.
- AWS infrastructure.

If you discover an issue outside the scope, document it rather than implementing unrelated changes.

---

# 15. Expected deliverables

The expected files are approximately:

```text
docker/
├── php/
│   ├── Dockerfile
│   ├── Dockerfile.prod
│   ├── php.ini
│   └── php.prod.ini
│
└── nginx/
    ├── Dockerfile.prod
    ├── default.conf
    └── default.prod.conf

docker-compose.yaml
docker-compose.prod.yaml

.dockerignore

docs/
└── deployment/
    └── aws-ecs-docker.md
```

This structure is a proposal, not a strict requirement.

Use existing conventions where possible.

Only create files that are actually necessary.

---

# 16. Acceptance criteria

The task is complete when:

- [ ] Production PHP Docker image builds successfully.
- [ ] Production Nginx Docker image builds successfully.
- [ ] PHP image contains Symfony and production dependencies.
- [ ] Nginx can communicate with PHP-FPM in the ECS-compatible architecture.
- [ ] Symfony HTTP requests work in the local production environment.
- [ ] `/healthz` returns HTTP 200.
- [ ] Existing development Docker Compose remains functional.
- [ ] Production images do not require source-code bind mounts.
- [ ] Xdebug is absent from the production PHP image.
- [ ] JWT secrets are not included in Docker images.
- [ ] DATABASE_URL can be injected at runtime.
- [ ] Production PHP image supports Doctrine console commands.
- [ ] Application logs are available through stdout/stderr.
- [ ] Documentation includes build and testing instructions.
- [ ] No AWS infrastructure has been modified.
- [ ] Existing automated tests and static analysis pass, or failures are documented.

---

# 17. Final response format

After implementation, provide:

## 1. Repository analysis

Summarize the initial findings.

## 2. Implemented changes

Describe every added or modified file.

## 3. Architecture decisions

Explain important decisions regarding:

- Multi-stage builds.
- PHP-FPM networking.
- Nginx configuration.
- Composer dependencies.
- JWT secrets.
- Runtime permissions.
- Health checks.

## 4. Validation

List commands executed and their actual results.

Clearly distinguish successful tests from tests that could not be executed.

## 5. Remaining risks

List unresolved problems or assumptions requiring verification.

## 6. Next AWS deployment step

Provide the exact commands needed to build, tag and push the images to:

```text
catalogify-php
catalogify-nginx
```

in Amazon ECR, region `eu-north-1`.

Do not execute the push.

---

# FINAL INSTRUCTION

Work as a senior PHP/Symfony engineer and DevOps engineer.

First inspect the existing codebase and understand the actual implementation.

Then implement the smallest maintainable set of changes necessary to make Catalogify production-container ready for AWS ECS.

Do not rewrite unrelated application code.

Do not introduce unnecessary complexity.

Do not claim successful validation without executing the relevant checks.

The goal is a focused, reviewable pull request:

**build(docker): prepare production images for AWS ECS**
