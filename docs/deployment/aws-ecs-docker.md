# Catalogify production containers for ECS

The two images target ECS EC2 tasks using `awsvpc`: Nginx listens on 80 and
forwards only the Symfony front controller to PHP-FPM at `127.0.0.1:9000`.
Build both images from the same clean Git revision. Neither needs source mounts.
No AWS resources are created by these files.

## Repository findings and image contents

Composer requires PHP >=8.5 <8.6; the lock file installs Symfony 8.1.8,
Doctrine ORM 3.7.5 / DBAL 4.5.0 and LexikJWT 3.2.0. MySQL 8.4 is supported by
DBAL; provide its server version in DATABASE_URL. Messenger has only a synchronous
transport, so this task needs no Supervisor or worker. No application code uses
FFmpeg, AMQP, PostgreSQL or persistent local uploads, so those are omitted.
Redis remains installed because the locked Redis Messenger package requires it.

The PHP build stage runs locked Composer installation with `--no-dev`, optimized
autoloading and `--no-scripts`. Symfony Runtime's Composer plugin stays enabled
so `autoload_runtime.php` is generated. Flex's cache/asset auto-scripts are not
executed at build time; there are no bundle assets to install currently.
Composer and compilers are absent from the runtime stage. Extensions include
PDO MySQL, Intl, ZIP, Redis and OPcache, plus those provided by the PHP base
(XML, mbstring, OpenSSL, sodium, ctype, iconv, JSON, etc.). No Xdebug.

PHP runs as www-data; source and dependencies remain root-owned. Only `var/`
and temporary files are writable. FPM uses four workers with a 256 MiB per-request
limit; size ECS memory for aggregate worker usage, OPcache, Nginx and overhead,
and tune after measuring load. Cache is cleared/warmed at FPM startup using runtime
configuration, never build secrets. Console commands also use the entrypoint but
skip warmup. No startup command runs migrations. Signals reach FPM via `exec`;
allow at least 30 seconds for graceful shutdown. PHP and Symfony's default logger
write to stderr; Nginx uses stdout/stderr. Configure ECS awslogs later.

Nginx contains only `public/` assets, removes its copy of index.php and permits
only the internal front controller. Hidden paths and arbitrary PHP-like files are
rejected. Both Nginx and PHP permit 500 MiB request bodies, matching development;
multipart overhead counts toward the total. No upload storage is implemented.

The existing index.php was ignored by a broad `public` Git rule. That rule is
removed; the original front controller is now included. The development php.ini
mount pointed to an empty directory; it is supplied as a real file with upload
limits. Development Compose, Dockerfile and upstream remain unchanged.

## Runtime configuration and secrets

| Variable | Source / value |
| --- | --- |
| APP_ENV | `prod` (image default) |
| APP_DEBUG | `0` (image default) |
| APP_SECRET | ECS secret, strong random application secret |
| DATABASE_URL | ECS secret: `mysql://<USER>:<URL_ENCODED_PASSWORD>@<HOST>:3306/<DB>?serverVersion=8.4.0&charset=utf8mb4` |
| DEFAULT_URI | Public HTTPS URL, for console URL generation |
| JWT_PRIVATE_KEY_BASE64 | ECS secret containing base64 of private PEM bytes |
| JWT_PUBLIC_KEY_BASE64 | ECS secret containing base64 of matching public PEM bytes |
| JWT_PASSPHRASE | ECS secret; explicitly empty for an unencrypted key |
| JWT_SECRET_KEY | Defaults to `/tmp/catalogify-jwt/private.pem` |
| JWT_PUBLIC_KEY | Defaults to `/tmp/catalogify-jwt/public.pem` |

Generate production signing keys outside the build and store them in Secrets
Manager (or another ECS-supported secret source). Supply the **same key pair and
passphrase to all tasks**. Base64 is an encoding, not encryption. The entrypoint
decodes with umask 077 into task-local temporary files and removes the base64
variables from its child environment. Existing Lexik configuration reads those
file paths without authentication changes. Alternatively mount readable secret
PEM files and set JWT_SECRET_KEY/JWT_PUBLIC_KEY accordingly, omitting both base64
variables. The passphrase and other injected secrets remain runtime environment
variables; restrict ECS exec and task-definition access. Never log or bake them
into image layers. Rotation requires coordinating signing and verification keys
across tasks; a rolling deployment with different key pairs breaks tokens.

All .env files, PEM/key files, private vault decryption keys, Composer auth,
local vendor/cache and tests are excluded from the build context. The PHP image
creates an empty .env for Symfony Dotenv and relies on runtime variables, so no
development credentials are inherited. Keep future secrets out of other source
files too. The local ignored development credentials should never be reused.

## Local production verification

Use Docker Compose v2 and OpenSSL, Python 3 and curl. Run from the repository root.
These commands generate throwaway local credentials and keys in an ignored file;
never use production credentials or the AWS RDS endpoint here.

```bash
python3 - <<'PY'
import base64, pathlib, secrets, subprocess, tempfile
with tempfile.TemporaryDirectory() as directory:
    private = pathlib.Path(directory) / 'private.pem'
    public = pathlib.Path(directory) / 'public.pem'
    subprocess.run(['openssl', 'genpkey', '-algorithm', 'RSA', '-pkeyopt',
                    'rsa_keygen_bits:2048', '-out', str(private)], check=True)
    subprocess.run(['openssl', 'pkey', '-in', str(private), '-pubout',
                    '-out', str(public)], check=True)
    values = {
        'PROD_APP_SECRET': secrets.token_hex(32),
        'PROD_MYSQL_DATABASE': 'catalogify_local',
        'PROD_MYSQL_USER': 'catalogify_local',
        'PROD_MYSQL_PASSWORD': secrets.token_hex(24),
        'PROD_MYSQL_ROOT_PASSWORD': secrets.token_hex(24),
        'PROD_JWT_PRIVATE_KEY_BASE64': base64.b64encode(private.read_bytes()).decode(),
        'PROD_JWT_PUBLIC_KEY_BASE64': base64.b64encode(public.read_bytes()).decode(),
        'PROD_JWT_PASSPHRASE': '',
    }
    target = pathlib.Path('.env.prod.local')
    target.touch(mode=0o600, exist_ok=False)
    target.write_text(''.join(f'{key}={value}\n' for key, value in values.items()))
PY

docker build -f docker/php/Dockerfile.prod -t catalogify-php:test .
docker build -f docker/nginx/Dockerfile.prod -t catalogify-nginx:test .
docker compose --env-file .env.prod.local -f docker-compose.prod.yaml config --quiet
docker compose --env-file .env.prod.local -f docker-compose.prod.yaml up -d --build --wait
# One-off operation, explicitly run by the operator:
docker compose --env-file .env.prod.local -f docker-compose.prod.yaml exec php \
  php bin/console doctrine:migrations:migrate --no-interaction
sh docker/tests/production-smoke.sh
# Stop containers; preserve the local test DB volume:
docker compose --env-file .env.prod.local -f docker-compose.prod.yaml down
```

Port 8081 is loopback-only. Set PROD_HTTP_PORT to change it (also export it for the
smoke script). MySQL is isolated on a dedicated network without a published port.
Use URL-safe credentials or URL-encode them when constructing DATABASE_URL.
Compose's `network_mode: service:php` makes Nginx share PHP's localhost; the HTTP
port mapping therefore belongs to PHP. Recreate the pair together when replacing
PHP. The sole volume holds the local MySQL test data, never application source.
A fresh volume needs migrations. Changing credentials doesn't update an existing
MySQL volume; preserve its original .env.prod.local or remove the disposable
volume explicitly before regenerating credentials.

PHP's container health check sends a FastCGI ping and verifies `pong`; it checks
FPM workers without querying the database. `/healthz` is a static Nginx liveness
response, **not Symfony or database readiness**. Use both container health states
in ECS and the HTTP endpoint for ALB. The smoke script separately checks Symfony
security and validation over HTTP, then creates a uniquely named disposable user,
logs in and accesses the protected API to verify MySQL and JWT signing end to end.
Run it only against this disposable local database; each run leaves a test user. No health probe asserts database availability.

## ECS deployment requirements and limitations

Publish only port 80 through the ALB and ECS security groups; never allow public
9000 ingress. FPM listens on the task interface for non-root operation, so security
groups must also block direct access from other tasks. Use the same task network
namespace, essential containers and a PHP HEALTHY startup dependency for Nginx.
Restrict deployment to prod/APP_DEBUG=0. Keep writable task-local cache and /tmp;
a read-only root filesystem requires separate writable mounts for those paths
and Nginx runtime paths. Task cache may contain resolved configuration; do not
export it as an artifact. API auth is stateless; filesystem sessions and future
uploads must use shared external storage before features depend on them.

No ALB proxy trust policy is guessed here. Configure trusted proxies and forwarded
headers for the actual ALB/CloudFront topology before relying on generated HTTPS
URLs or client IPs. Enforce TLS and origin restrictions in the infrastructure phase.
RDS TLS/CA validation also needs an explicit deployment policy and verification.

Private subnets currently have no NAT. ECS hosts/tasks need an egress strategy
for ECR image pulls, S3 image layers, Secrets Manager, CloudWatch Logs and any
outbound application calls (appropriate VPC endpoints and/or NAT). The images do
not solve this infrastructure prerequisite. Workers must be a separate deployment
if Messenger is later changed to asynchronous transport. No persistent file
storage is provisioned. Migrations belong in a dedicated one-off ECS task, once
per release, with rollout compatibility considered separately.

Composer packages are locked and Redis uses an explicit PECL release. PHP,
Composer, Alpine packages, MySQL and Nginx base tags still receive updates. For
byte-level repeatability promote tested base-image digests in a future dependency
update process. Match image platform to EC2 instances (amd64 or arm64); the RDS
instance architecture does not dictate the application image architecture.

## Validation performed

Both production `docker build` commands succeeded, as did production and
development Compose configuration validation. Production Compose started all
three services healthy without source mounts. A local one-off migration succeeded;
`lint:container`, `lint:yaml config/` and `doctrine:schema:validate` all passed.
The HTTP smoke test passed health, validation, registration, login and protected
API checks against local MySQL 8.4. The existing development stack remained
healthy and its HTTP health endpoint returned 200.

The host CLI is PHP 8.3, so existing checks ran with PHP 8.5.12 in the existing
development image, mounting the checkout at /app:

```bash
docker run --rm -v "$PWD:/app" -w /app catalogify-php:latest php bin/phpunit
docker run --rm -v "$PWD:/app" -w /app catalogify-php:latest vendor/bin/phpstan analyse --memory-limit=1G
docker run --rm -v "$PWD:/app" -w /app catalogify-php:latest vendor/bin/php-cs-fixer fix --dry-run --diff
```

Results: PHPUnit 14 tests / 86 assertions; PHPStan no errors; CS Fixer no changes
needed in 38 files. Runtime inspection verified non-root PHP, writable cache/logs,
root-owned source, production dependencies, no Composer/compiler/Xdebug and
`display_errors=Off`. Exported image contents were scanned for the actual local
JWT keys and secret environment values; none were found. BuildKit flags
JWT_SECRET_KEY's ENV name heuristically; its image value is only a PEM **path**,
not key material. No AWS tests or pushes were performed.

## Next phase: publish to ECR (do not run as part of this task)

Commit the reviewed changes first. Use an immutable Git SHA tag and the same
checkout for both images. Replace the account and region placeholders; the
expected region is `eu-north-1`. Do not use `latest`. Authenticate through an AWS
profile or role, never build arguments containing credentials.

```bash
AWS_ACCOUNT_ID='<ACCOUNT_ID>'
AWS_REGION='<AWS_REGION>' # eu-north-1
GIT_SHA='<GIT_SHA>'       # full commit SHA of the clean checkout
ECR_REGISTRY="${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
aws ecr get-login-password --region "$AWS_REGION" |
  docker login --username AWS --password-stdin "$ECR_REGISTRY"
docker build -f docker/php/Dockerfile.prod -t "catalogify-php:${GIT_SHA}" .
docker build -f docker/nginx/Dockerfile.prod -t "catalogify-nginx:${GIT_SHA}" .
docker tag "catalogify-php:${GIT_SHA}" "$ECR_REGISTRY/catalogify-php:${GIT_SHA}"
docker tag "catalogify-nginx:${GIT_SHA}" "$ECR_REGISTRY/catalogify-nginx:${GIT_SHA}"
docker push "$ECR_REGISTRY/catalogify-php:${GIT_SHA}"
docker push "$ECR_REGISTRY/catalogify-nginx:${GIT_SHA}"
```

Record the resulting image digests for the later task definition. Immutable ECR
tags reject a second push of a different image under the same SHA: reuse the
already published release or commit changes under a new SHA.

References: [Docker Compose service networking](https://docs.docker.com/reference/compose-file/services/#network_mode),
[Symfony deployment](https://symfony.com/doc/current/deployment.html).
