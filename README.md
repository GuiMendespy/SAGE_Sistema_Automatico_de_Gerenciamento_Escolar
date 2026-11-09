# SAGE — Sistema de Grade de Aulas

Especificação: [ESPECIFICAÇÃO.md](ESPECIFICAÇÃO.md). Fase atual: **2 — Cadastros**.

Cada fase está numa branch própria, empilhada sobre a anterior (`fase-1-base` → `fase-2-cadastros` → …).
Ao trocar para uma branch **anterior**, o banco pode ter migrations de fases posteriores: recrie-o com
`docker compose down -v && docker compose up --build`.

O protótipo estático antigo (`index.html`, `script.js`, `horarios.json`) continua na raiz só como referência; não faz parte do sistema novo.

## Estrutura

```
backend/    Django + DRF
  contas/   Usuario, Escola, Administrador, login
  grades/   Local, Horario, Grade, Turma, Grupo, Professor, Disciplina, Carga
frontend/   Next.js (App Router)
  app/(admin)/  área logada: painel, grades, locais, horários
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
docker compose exec backend python manage.py test
```

## API (Fase 1)

| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/api/auth/csrf` | Entrega o cookie `csrftoken` |
| POST | `/api/auth/cadastro` | `{nome_escola, nome, email, senha}` → cria escola + admin principal e já loga |
| POST | `/api/auth/login` | `{email, senha}` |
| POST | `/api/auth/logout` | Encerra a sessão |
| GET | `/api/auth/me` | Usuário logado e suas escolas (403 se não logado) |

### Fase 2 — Cadastros

Todas as rotas exigem login de administrador e só enxergam dados da escola dele.

| Rota | Descrição |
| --- | --- |
| `/api/locais` | Locais da escola (valem para todas as grades) |
| `/api/horarios` | Horários e intervalos por turno (`turno`, `inicio`, `duracao_minutos`, `intervalo`); não podem se sobrepor no mesmo turno |
| `/api/grades` | Grades (criadas como rascunho) |
| `/api/grades/<id>/turmas`, `/grupos`, `/professores`, `/disciplinas` | Cadastros da grade |
| `/api/grades/<id>/cargas` | POST faz *upsert* por (turma, disciplina); `aulas_semana: 0` remove |

Só grades em **rascunho** podem ser alteradas (as demais respondem 409).

Todo POST exige o cabeçalho `X-CSRFToken` com o valor do cookie `csrftoken`.
