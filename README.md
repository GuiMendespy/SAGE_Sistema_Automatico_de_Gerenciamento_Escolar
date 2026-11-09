# SAGE — Sistema de Grade de Aulas

Especificação: [ESPECIFICAÇÃO.md](ESPECIFICAÇÃO.md). Fase atual: **1 — Base** (cadastro da escola e login do administrador principal).

O protótipo estático antigo (`index.html`, `script.js`, `horarios.json`) continua na raiz só como referência; não faz parte do sistema novo.

## Estrutura

```
backend/    Django + DRF (app "contas": Usuario, Escola, Administrador)
frontend/   Next.js (App Router): /, /cadastro, /entrar, /painel
docker-compose.yml   db (PostgreSQL 16), backend (:8000), frontend (:3000)
```

O navegador fala só com o Next em `localhost:3000`; o Next repassa `/api/*` ao Django.
Assim a sessão do Django (cookie) e o CSRF funcionam sem CORS.

## Rodando

```bash
cp .env.example .env          # só na primeira vez
docker compose up --build
```

- App: http://localhost:3000
- Admin do Django (donos da plataforma): http://localhost:8000/admin
  — crie o login com `docker compose exec backend python manage.py createsuperuser`

## Testes automatizados (backend)

```bash
docker compose exec backend python manage.py test contas
```

## API (Fase 1)

| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/api/auth/csrf` | Entrega o cookie `csrftoken` |
| POST | `/api/auth/cadastro` | `{nome_escola, nome, email, senha}` → cria escola + admin principal e já loga |
| POST | `/api/auth/login` | `{email, senha}` |
| POST | `/api/auth/logout` | Encerra a sessão |
| GET | `/api/auth/me` | Usuário logado e suas escolas (403 se não logado) |

Todo POST exige o cabeçalho `X-CSRFToken` com o valor do cookie `csrftoken`.
