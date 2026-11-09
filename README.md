# SAGE — Sistema de Grade de Aulas

Especificação: [ESPECIFICAÇÃO.md](ESPECIFICAÇÃO.md). Fase atual: **7 — Administradores** (MVP completo).

Cada fase está numa branch própria, empilhada sobre a anterior (`fase-1-base` → `fase-2-cadastros` → …).
Ao trocar para uma branch **anterior**, o banco pode ter migrations de fases posteriores: recrie-o com
`docker compose down -v && docker compose up --build`.

O protótipo estático antigo (`index.html`, `script.js`, `horarios.json`) continua na raiz só como referência; não faz parte do sistema novo.

## Estrutura

```
backend/    Django + DRF
  contas/   Usuario, Escola, Administrador, Convite; login, convites, recuperação de senha
  grades/   Local, Horario, Grade, Turma, Grupo, Professor, Disciplina, Carga, Aula,
            Restricoes, IndisponibilidadeProfessor/Local; conflitos.py (detecção)
frontend/   Next.js (App Router)
  app/(admin)/  área logada: painel, grades, locais, horários
  app/escola/[slug]/  consulta pública (sem login)
docker-compose.yml   db (PostgreSQL 16), backend (:8000), frontend (:3000),
                     agendador (publicação automática), mailpit (e-mails de dev, :8025)
```

O navegador fala só com o Next em `localhost:3000`; o Next repassa `/api/*` ao Django.
Assim a sessão do Django (cookie) e o CSRF funcionam sem CORS.

## Rodando

```bash
cp .env.example .env          # só na primeira vez
docker compose up --build
```

- App: http://localhost:3000
- E-mails enviados (desenvolvimento): http://localhost:8025
- Admin do Django (donos da plataforma): http://localhost:8000/admin
  — crie o login com `docker compose exec backend python manage.py createsuperuser`

### Dados de demonstração

```bash
docker compose exec backend python manage.py popular_exemplo
```

Cria a "Escola Exemplo" (login `demo@exemplo.com` / `demo12345!`) com horários, locais, turmas (uma com grupos),
disciplinas, carga e algumas aulas já colocadas. Rodar de novo recria a escola do zero.

> Ao mudar dependências do frontend (`package.json`), recrie o container com `docker compose up -d --build -V frontend`.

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

### Fase 3 — Montagem

| Rota | Descrição |
| --- | --- |
| `/api/grades/<id>/aulas` | Blocos: `turma`, `grupo?`, `disciplina`, `professor?`, `local?`, `dia` (0=segunda … 5=sábado), `horario` |

- Uma turma não pode ter duas aulas no mesmo horário; grupos diferentes podem. Intervalos não recebem aula.
- **Edição simultânea:** escritas com o cabeçalho `X-Grade-Versao` respondem 409 (`codigo: grade_alterada`) se a grade
  mudou desde que foi aberta; o frontend pergunta e reenvia com `X-Forcar: 1` (o último a salvar vence).
- Excluir local em uso na grade publicada é bloqueado; em rascunhos/arquivadas as aulas ficam "sem local".
- Excluir professor deixa as aulas "sem professor"; excluir horário remove suas aulas (bloqueado se estiver na publicada).

### Fase 4 — Restrições

| Rota | Descrição |
| --- | --- |
| `/api/grades/<id>/restricoes` | GET/PATCH: `professor_dois_lugares` (padrão ligado), `local_duplo` (ligado), `turmas_juntas_permitido` (desligado) |
| `/api/grades/<id>/indisponibilidades-professor` | `{professor, dia, horario}`; POST idempotente, DELETE remove |
| `/api/grades/<id>/indisponibilidades-local` | `{local, dia, horario}` |
| `/api/grades/<id>/conflitos` | Restrições quebradas: `[{tipo, mensagem, aulas: [ids]}]` |

- Restrições **nunca bloqueiam**: criar/alterar aula responde com `conflitos` envolvendo a aula; a tela pergunta
  *Manter assim / Desfazer / Mudar restrições*.
- **Turmas juntas** = mesmo horário, mesmo professor, mesma disciplina e mesmo local em turmas diferentes. Isso não conta
  como "professor em dois lugares" nem como "local ocupado duas vezes"; só avisa se `turmas_juntas_permitido` estiver
  desligado. Grupos da mesma turma com o mesmo professor não são "turmas juntas".

Todo POST exige o cabeçalho `X-CSRFToken` com o valor do cookie `csrftoken`.

### Fase 5 — Ciclo de vida

| Rota | Descrição |
| --- | --- |
| `POST /api/grades/<id>/copiar` | `{nome}` → novo rascunho com turmas, grupos, professores, disciplinas, cargas, aulas e restrições |
| `POST /api/grades/<id>/publicar` | Publica um rascunho; a publicada anterior vai para Arquivadas. Com restrições quebradas responde 409 (`restricoes_quebradas` + `conflitos`); reenviar com `{forcar: true}` |
| `POST /api/grades/<id>/agendar` | `{data_publicacao}` (horário de Brasília) ou `null` para cancelar |

- Estados: **rascunho** (editável), **publicada** (exatamente uma; não editável), **arquivada** (só consulta/cópia).
- O serviço `agendador` roda `python manage.py publicar_agendadas` a cada minuto. Grade com restrição quebrada **não é
  publicada**: fica "travada" e todos os administradores recebem um e-mail (uma vez). O administrador confirma
  publicando manualmente.

### Fase 6 — Consulta pública e exportação

- Página pública: `http://localhost:3000/escola/<slug>` (o link aparece no Painel). Mostra só a grade **publicada**,
  com filtros por turma, professor e local (ficam na URL, ex.: `?visao=professor&id=3`). No celular, mostra um dia por vez.
- Grupos de uma turma aparecem lado a lado na mesma célula.

| Rota | Descrição |
| --- | --- |
| `GET /api/publico/<slug>` | Sem login. Grade publicada e cadastros necessários para exibi-la |
| `GET /api/publico/<slug>/exportar?visao=&formato=&ids=` | Sem login. Exporta a visão atual |
| `GET /api/grades/<id>/exportar?visao=&formato=&ids=todos` | Administrador: exportação em lote de qualquer grade (aba "Exportar") |

`visao`: `turma` · `professor` · `local`. `formato`: `pdf` (uma página por item) · `xlsx` (uma aba por item) ·
`csv` (um arquivo, separador `;`). `ids`: `todos` ou `1,2,3`.

### Fase 7 — Administradores

| Rota | Quem | Descrição |
| --- | --- | --- |
| `GET /api/administradores` | admins | Lista os administradores da escola |
| `DELETE /api/administradores/<id>` | principal | Remove um administrador comum (o principal não pode ser removido) |
| `POST /api/administradores/<id>/transferir` | principal | Transfere a propriedade; o antigo principal vira comum |
| `GET/POST /api/convites`, `DELETE /api/convites/<id>` | principal | Convites pendentes / gerar link / cancelar |
| `GET/POST /api/convites/aceitar/<token>` | público | Ver a escola do convite / criar o login (vira administrador comum e já entra) |
| `POST /api/auth/senha/esqueci`, `/api/auth/senha/redefinir` | público | Recuperação de senha por e-mail |

- O convite é de **uso único** e expira em **7 dias**. O link vem como `FRONTEND_URL/convite/<token>`.
- Ao remover um administrador sem outra escola, a conta dele é apagada (o e-mail fica livre para um novo convite).
