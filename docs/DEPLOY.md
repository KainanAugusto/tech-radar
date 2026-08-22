# Deploy — Tech Radar

Pipeline: push na `main` → CI (lint/type-check/build/test) → build multi-arch e
push das imagens Docker pro GHCR → deploy via SSH na VPS → containers
reiniciados com `--wait` (só considera sucesso se o healthcheck responder).
Tudo automático a partir do momento em que o setup inicial abaixo estiver
feito uma única vez.

## Arquitetura

```
GitHub push (main)
  └─ .github/workflows/deploy.yml
       1. verify        — chama ci.yml (lint, type-check, build, test)
       2. build-and-push — builda apps/api/Dockerfile e apps/web/Dockerfile
                            (linux/amd64 + linux/arm64), push para
                            ghcr.io/<owner>/<repo>/{api,web}:<sha> e :latest
       3. deploy         — copia docker-compose.prod.yml via SCP para
                            /opt/node/tech-radar na VPS, `docker compose pull`,
                            sobe com --wait (aborta se algum healthcheck falhar)
```

Na VPS, `docker-compose.prod.yml` (renomeado para `docker-compose.yml` em
`/opt/node/tech-radar`) sobe 3 containers numa rede docker isolada
(`tech_radar_net`): `tech-radar-postgres` (sem porta exposta ao host),
`tech-radar-api` (porta 3001) e `tech-radar-web` (porta 3000).

Migração de schema (`prisma migrate deploy`) roda sozinha no boot do container
da api — é o `CMD` do `apps/api/Dockerfile`. O deploy não precisa (e não deve)
reimplementar isso via SSH.

**`pnpm seed` (aplicar `data/repos.yaml`) e `pnpm discover` continuam fora do
pipeline**, de propósito — o cron do `DISCOVERY_CRON` já cobre discovery
semanal, e semear o `repos.yaml` é ação manual, só quando o arquivo muda
(ver [ROADMAP.md](ROADMAP.md)). Rode via SSH direto quando precisar:

```bash
ssh <user>@<vps> "cd /opt/node/tech-radar && docker compose exec api node dist/cli/seed.js"
```

## Setup inicial (uma vez só)

### 1. Repositório GitHub

```bash
cd /Users/kainan/Documents/GitHub/Pessoal/tech-radar
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin <URL_DO_SEU_REPO>
git push -u origin main
```

### 2. Secrets e variáveis do GitHub Actions

Em **Settings → Secrets and variables → Actions** do repositório:

| Tipo | Nome | Valor |
|---|---|---|
| Secret | `DEPLOY_SSH_HOST` | IP público ou hostname da VPS |
| Secret | `DEPLOY_SSH_USER` | usuário SSH (se não for `root`, precisa estar no grupo `docker` — `usermod -aG docker <usuario>`, senão o `docker.sock` não é acessível na hora do deploy) |
| Secret | `DEPLOY_SSH_KEY` | conteúdo da chave **privada** SSH dedicada ao deploy |
| Secret | `DEPLOY_SSH_PORT` | opcional, só se a porta SSH não for 22 |
| Variable | `NEXT_PUBLIC_API_URL` | URL pública que o **navegador** vai usar pra falar com a API — ex. `http://<ip-da-vps>:3001`, ou `https://api.seudominio.com` se/quando houver domínio + reverse proxy. Fica embutido no bundle do Next em build time: mudar isto exige rodar o workflow de novo, reiniciar o container não basta. |

`secrets.GITHUB_TOKEN` usado pra autenticar no GHCR **já existe automaticamente
em toda run** — não confundir com o `GITHUB_TOKEN` do passo 4 abaixo, que é
outra credencial, para outra API, com outro dono.

Se ainda não existir uma chave SSH dedicada pra deploy (não reaproveite sua
chave pessoal):

```bash
ssh-keygen -t ed25519 -C "github-actions-deploy" -f ./tech_radar_deploy_key -N ""
ssh-copy-id -i tech_radar_deploy_key.pub <usuario>@<ip-da-vps>
# cole o conteúdo de tech_radar_deploy_key (a privada) no secret DEPLOY_SSH_KEY
```

### 3. VPS — diretório, `.env` e login no GHCR

```bash
ssh <usuario>@<ip-da-vps>
mkdir -p /opt/node/tech-radar
chown -R <usuario>:<usuario> /opt/node/tech-radar   # se DEPLOY_SSH_USER não for root
cd /opt/node/tech-radar
```

Crie `/opt/node/tech-radar/.env` (nunca commitado — vive só na VPS):

```bash
GITHUB_TOKEN=ghp_...      # PAT read-only da API do GitHub — ver docs/COLETA-DE-DADOS.md.
                           # NADA A VER com o GITHUB_TOKEN das Actions: este é o token que
                           # o COLLECTOR usa pra chamar api.github.com; sem ele o boot da
                           # api falha (validação em apps/api/src/config/env.ts).
POSTGRES_USER=techradar
POSTGRES_PASSWORD=$(openssl rand -base64 24)
POSTGRES_DB=techradar
COLLECT_CRON=0 3 * * *
DISCOVERY_CRON=0 4 * * 0
```

Repositório é **privado** → as imagens no GHCR também nascem privadas → a VPS
precisa se autenticar pra puxá-las. O passo `deploy` do workflow já faz
`docker login ghcr.io` a cada execução usando o token efêmero da Action — não
precisa configurar nada a mais aqui só por causa disso.

Abra as portas 3000 (web) e 3001 (api) no Security Group da instância EC2 —
sem isso os containers sobem saudáveis mas ninguém de fora alcança.

### 4. Primeiro deploy

Dê `git push` na `main` (ou rode o workflow manualmente em Actions → Deploy →
Run workflow). Acompanhe em **Actions** no GitHub — se o passo `deploy`
falhar com "`.env` não existe", é o passo 3 acima que ficou pendente.

## Comandos úteis (na VPS)

```bash
cd /opt/node/tech-radar

docker compose ps                    # status dos 3 containers
docker compose logs -f api           # logs em tempo real (inclui o cron)
docker compose logs -f web
docker compose exec postgres psql -U techradar -d techradar

# Rollback manual pra uma tag/commit anterior:
export GHCR_REPOSITORY=<owner>/<repo minusculo>
IMAGE_TAG=<sha do commit anterior> docker compose up -d api web
```

## O que este pipeline não faz (de propósito)

- **Não builda na VPS.** Todo build acontece no GitHub Actions (mais CPU/RAM
  disponível, e a VPS não trava por 2 minutos compilando Next.js a cada
  deploy) — a VPS só puxa imagem pronta.
- **Não roda `pnpm seed` nem `pnpm discover` automaticamente.** São ações de
  curadoria/dados, não de deploy de código — rodar num pipeline de CD
  misturaria os dois conceitos e gastaria requests do GitHub à toa em todo
  push que não mexeu em `data/repos.yaml`.
- **Não configura domínio/HTTPS.** Os containers sobem com porta exposta
  direto (3000/3001). Reverse proxy (nginx/Caddy) + certificado é um passo
  seguinte, não bloqueante pro deploy funcionar.
