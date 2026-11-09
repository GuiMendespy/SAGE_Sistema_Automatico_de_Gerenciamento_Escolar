# Especificação — Sistema de Grade de Aulas

**Versão 1.0 — MVP. Objetivo: colocar o sistema no ar para testes com escolas reais e validar a ideia. Tudo que não está neste documento fica para versões futuras.**

## 1. Visão geral

Site (web) para escolas montarem e publicarem a grade horária de aulas. O sistema é multi-escola: cada escola tem seus próprios dados, isolados das demais. A montagem da grade é feita apenas por administradores da escola; a consulta é pública, por link.

## 2. Atores e permissões

| Ator | Login | Pode fazer |
| --- | --- | --- |
| Donos da plataforma | Sim | Administração geral do sistema |
| Administrador principal (criador) | Sim | Tudo que o administrador comum faz, mais: convidar e remover administradores, transferir a propriedade. Não pode ser removido |
| Administrador comum | Sim | Criar e editar grades, cadastros, restrições e locais. Não pode adicionar nem remover ninguém |
| Público (professores, alunos, responsáveis) | Não | Apenas consultar a grade publicada e exportar a visão atual |

### 2.1 Cadastro da escola

- A escola se cadastra sozinha pelo site. Quem faz o cadastro vira o administrador principal.
- Pagamento pelo site está fora do escopo desta versão.

### 2.2 Administradores

- Uma escola pode ter vários administradores.
- O principal convida por um link de convite, que ele copia e envia por qualquer meio (WhatsApp, e-mail etc.).
- O link é de uso único e expira em 7 dias.
- Ao aceitar, o convidado cria o próprio login e senha.
- O principal pode transferir a propriedade para outro administrador. Após a transferência, o antigo principal continua como administrador comum; o novo principal decide se o remove.

## 3. Estrutura de tempo

- Dias: segunda a sábado.
- Turnos: manhã, tarde e noite.
- Cada escola configura os próprios horários (início e duração de cada aula) e intervalos (recreio).
- A grade representa uma semana padrão que se repete durante todo o período. Não há eventos avulsos (ex.: uma aula de campo isolada).

## 4. Entidades

| Entidade | Escopo | Campos |
| --- | --- | --- |
| Escola | Plataforma | Dados de cadastro, administradores, link público |
| Local | Escola (vale para todas as grades) | Nome livre (ex.: Sala 1, Laboratório 1 de Programação, Auditório) |
| Grade | Escola | Nome (ex.: 2027.1), estado, data de publicação opcional, restrições |
| Turma | Grade | Nome, grupos opcionais |
| Professor | Grade | Apenas nome |
| Disciplina | Grade | Nome, cor |
| Carga da disciplina na turma | Grade | Turma, disciplina, quantidade de aulas por semana |
| Aula (bloco) | Grade | Turma (ou grupo), disciplina, professor, local (opcional), dia e horário |

### 4.1 Regras das entidades

- Cada bloco equivale a um horário de aula. Aula dupla é feita colocando dois blocos seguidos.
- O professor é definido por bloco. Uma mesma disciplina numa turma pode ser dividida entre vários professores.
- Não há limite de carga por professor.
- Uma turma pode ter aulas em turnos diferentes.
- A turma não tem sala padrão: o local é escolhido em cada bloco.
- Uma turma pode ser dividida em quantos grupos o administrador quiser (Grupo 1, Grupo 2…), que podem ter aulas diferentes no mesmo horário.
- Duas ou mais turmas podem compartilhar o mesmo bloco/professor, desde que a restrição correspondente esteja liberada.

### 4.2 Locais

- Locais pertencem à escola e são compartilhados por todas as grades.
- Renomear um local altera o nome em todas as grades.
- Excluir um local:
  - Se estiver em uso na grade publicada: bloqueado até que os horários sejam liberados.
  - Se estiver em uso só em rascunhos ou arquivadas: é excluído, e as aulas afetadas ficam sem local.
- Aulas sem local são permitidas e aparecem destacadas com o aviso "sem local".

## 5. Ciclo de vida da grade

| Estado | Quantidade | Editável | Descrição |
| --- | --- | --- | --- |
| Publicada | Exatamente uma | Não diretamente | Grade visível no link público |
| Rascunho / Preparada | Várias | Sim | Grade em construção ou pronta, aguardando publicação |
| Arquivada | Várias | Não | Grades publicadas anteriormente |

- Uma nova grade pode ser criada do zero ou copiando outra (publicada, rascunho ou arquivada).
- A cópia leva turmas, professores, disciplinas, cargas, aulas e restrições.
- A publicação pode ser manual ou automática numa data escolhida pelo administrador.
- Ao publicar uma grade, a anterior vai para Arquivadas.
- Arquivadas podem ser consultadas, copiadas ou usadas como base para uma nova.

## 6. Montagem da grade

Fluxo recomendado, partindo da turma:

1. Configurar as restrições da grade (antes de montar).
2. Cadastrar turmas, professores e disciplinas.
3. Definir, para cada turma, quantas aulas de cada disciplina ela tem.
4. Arrastar os blocos para a grade e escolher professor e local.

### 6.1 Interface

- Grade em tabela (dias × horários), com arrastar e soltar.
- Painel lateral com as aulas pendentes da turma e contador (ex.: "Matemática — faltam 2 de 4"). Ao soltar um bloco, o contador diminui.
- Clicar num bloco, antes ou depois de soltar, abre a edição de turma, professor, local e demais dados.
- Blocos coloridos pela cor da disciplina.
- Visões: por turma, por professor e por local.

## 7. Restrições

- Ficam numa tela separada de configurações, por grade.
- Devem ser configuradas antes de montar a grade; podem ser alteradas depois.
- São copiadas junto quando a grade é copiada.
- Ao quebrar uma restrição, o sistema mostra um aviso (não bloqueia), perguntando se o administrador quer manter ou mudar a restrição, com atalho para a tela de restrições.

| Restrição | Padrão |
| --- | --- |
| Mesmo professor em dois lugares no mesmo horário | Ligada (avisa) |
| Mesmo local ocupado duas vezes no mesmo horário | Ligada (avisa) |
| Duas turmas juntas com o mesmo professor no mesmo bloco | Não permitido (switch desligado) |
| Indisponibilidade de professor (ex.: João não pode terça de manhã) | Configurável por professor |
| Indisponibilidade de local (ex.: Laboratório 1 fechado sexta à noite) | Configurável por local |

## 8. Consulta pública e exportação

- Um link público por escola, mostrando a grade publicada.
- Filtros por turma, professor, local etc.
- Na página pública, é possível exportar a visão atual em PDF, Excel ou CSV.
- O administrador pode fazer exportação em lote: escolhe a visão (turma, professor, local) e seleciona todos ou itens específicos.

## 9. Fora do escopo desta versão

- Pagamento.
- Login de professores, alunos e responsáveis.
- Histórico de versões além das grades arquivadas.
- Eventos avulsos (aulas que acontecem uma vez só).
- Agente de IA para auxiliar a criação de grades.

## 10. Decisões complementares

| Tema | Decisão |
| --- | --- |
| Dispositivos | Montagem da grade só no computador. Consulta pública funciona no celular e no computador |
| Idioma | Português por padrão; outros idiomas podem ser adicionados em versões futuras |
| Exportação | PDF, Excel e CSV |
| Grupos na visão pública | Os grupos de uma turma aparecem lado a lado na mesma célula |
| Publicação automática com restrição quebrada | Não publica; espera confirmação do administrador, que é avisado por e-mail |
| Frontend | Next.js com React |
| Backend | Python com Django |
| Banco de dados | PostgreSQL |

## 11. Decisões técnicas

| Ponto | Decisão |
| --- | --- |
| Edição simultânea | O último a salvar vence. Se a grade foi alterada por outro administrador desde que foi aberta, o sistema avisa antes de salvar |
| Isolamento entre escolas | Um único banco de dados; todas as tabelas de dados da escola têm `escola_id`, e toda consulta filtra por ele |
| Autenticação | Sessão do Django, com recuperação de senha por e-mail |
| API | Django REST Framework, consumida pelo frontend Next.js |
| Publicação automática | Tarefa agendada (Celery ou cron) que verifica as grades com data de publicação. Fuso horário: America/Sao\_Paulo |
| Envio de e-mail | Provedor SMTP configurável por variável de ambiente |
| Link público | `/escola/<slug-da-escola>`, com o slug gerado a partir do nome da escola |
| Arrastar e soltar | dnd-kit |
| Ambiente | Docker e Docker Compose (frontend, backend, PostgreSQL). Hospedagem será definida depois |

## 12. Fases de desenvolvimento do MVP

Cada fase deve terminar funcionando e testável antes de começar a próxima.

| Fase | Entrega | Pronto quando |
| --- | --- | --- |
| 1. Base | Projeto Next.js + Django + PostgreSQL em Docker; cadastro da escola e login do administrador principal | Uma escola consegue se cadastrar e entrar no sistema |
| 2. Cadastros | Locais, grades, turmas (com grupos), professores, disciplinas e carga por turma | Todos os cadastros podem ser criados, editados e excluídos, respeitando as regras da seção 4 |
| 3. Montagem | Tela da grade com arrastar e soltar, painel de aulas pendentes, edição de bloco e visões por turma, professor e local | Uma grade completa pode ser montada pela interface |
| 4. Restrições | Tela de restrições por grade, detecção de conflitos e avisos | Quebrar uma restrição mostra o aviso com atalho para a configuração |
| 5. Ciclo de vida | Estados (publicada, rascunho, arquivada), cópia de grade, publicação manual e automática, e-mail de publicação travada | É possível preparar a grade do próximo semestre e publicá-la |
| 6. Consulta pública | Link público com filtros, layout para celular e exportação em PDF, Excel e CSV, incluindo exportação em lote pelo administrador | Professores e alunos conseguem ver e baixar a grade sem login |
| 7. Administradores | Convite por link (uso único, 7 dias), administradores comuns, transferência de propriedade | O principal consegue convidar, remover e transferir a propriedade |
