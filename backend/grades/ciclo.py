"""Ciclo de vida da grade: cópia, publicação (manual e automática) e arquivamento."""

import logging

from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone

from contas.models import Administrador

from .conflitos import detectar
from .models import (
    Aula,
    Carga,
    Disciplina,
    Grade,
    Grupo,
    IndisponibilidadeLocal,
    IndisponibilidadeProfessor,
    Professor,
    Restricoes,
    Turma,
)

log = logging.getLogger(__name__)


class RestricoesQuebradas(Exception):
    def __init__(self, conflitos):
        super().__init__(f"{len(conflitos)} restrição(ões) quebrada(s)")
        self.conflitos = conflitos


@transaction.atomic
def copiar(origem: Grade, nome: str) -> Grade:
    """Nova grade em rascunho com turmas, grupos, professores, disciplinas, cargas, aulas e restrições.

    Locais e horários pertencem à escola e são apenas referenciados.
    """
    nova = Grade.objects.create(escola_id=origem.escola_id, nome=nome)
    kw = {"escola_id": origem.escola_id, "grade": nova}

    def clonar(model, campos, mapas=None):
        """Copia os objetos de `model` da grade de origem; devolve {id_antigo: id_novo}."""
        mapas = mapas or {}
        antigos = list(model.objects.filter(grade=origem).order_by("pk"))
        novos = model.objects.bulk_create(
            [
                model(
                    **kw,
                    **{c: getattr(o, c) for c in campos},
                    **{f"{fk}_id": (mapa.get(getattr(o, f"{fk}_id")) if getattr(o, f"{fk}_id") else None)
                       for fk, mapa in mapas.items()},
                )
                for o in antigos
            ]
        )
        return {a.pk: n.pk for a, n in zip(antigos, novos)}

    turmas = clonar(Turma, ["nome"])
    grupos = clonar(Grupo, ["nome"], {"turma": turmas})
    professores = clonar(Professor, ["nome"])
    disciplinas = clonar(Disciplina, ["nome", "cor"])
    clonar(Carga, ["aulas_semana"], {"turma": turmas, "disciplina": disciplinas})
    clonar(
        Aula,
        ["dia", "horario_id", "local_id"],
        {"turma": turmas, "grupo": grupos, "disciplina": disciplinas, "professor": professores},
    )
    clonar(IndisponibilidadeProfessor, ["dia", "horario_id"], {"professor": professores})
    clonar(IndisponibilidadeLocal, ["dia", "horario_id", "local_id"])

    r = Restricoes.da_grade(origem)
    Restricoes.objects.create(
        escola_id=origem.escola_id,
        grade=nova,
        professor_dois_lugares=r.professor_dois_lugares,
        local_duplo=r.local_duplo,
        turmas_juntas_permitido=r.turmas_juntas_permitido,
    )
    return nova


@transaction.atomic
def publicar(grade: Grade, forcar: bool = False) -> Grade:
    """Publica a grade; a publicada anterior vai para Arquivadas.

    Sem `forcar`, levanta RestricoesQuebradas se houver restrições quebradas.
    """
    grade = Grade.objects.select_for_update().get(pk=grade.pk)
    if grade.estado != Grade.Estado.RASCUNHO:
        raise ValueError("Só rascunhos podem ser publicados.")
    if not forcar:
        conflitos = detectar(grade)
        if conflitos:
            raise RestricoesQuebradas(conflitos)
    Grade.objects.filter(escola_id=grade.escola_id, estado=Grade.Estado.PUBLICADA).update(
        estado=Grade.Estado.ARQUIVADA
    )
    grade.estado = Grade.Estado.PUBLICADA
    grade.publicada_em = timezone.now()
    grade.data_publicacao = None
    grade.publicacao_travada_em = None
    grade.save()
    return grade


def avisar_publicacao_travada(grade: Grade, conflitos):
    emails = list(
        Administrador.objects.filter(escola_id=grade.escola_id).values_list("usuario__email", flat=True)
    )
    if not emails:
        return
    linhas = "\n".join(f"  • {c['mensagem']}" for c in conflitos)
    quando = timezone.localtime(grade.data_publicacao).strftime("%d/%m/%Y às %H:%M")
    send_mail(
        subject=f"Publicação da grade {grade.nome} aguardando confirmação",
        message=(
            f"A grade {grade.nome} estava agendada para ser publicada em {quando}, mas não foi publicada "
            f"porque tem {len(conflitos)} restrição(ões) quebrada(s):\n\n{linhas}\n\n"
            f"Entre no sistema para corrigir ou confirmar a publicação:\n"
            f"{settings.FRONTEND_URL}/grades\n"
        ),
        from_email=None,
        recipient_list=emails,
    )


def publicar_agendadas(agora=None) -> dict:
    """Executada periodicamente. Publica grades cuja data chegou; trava (e avisa) as que têm restrições quebradas."""
    agora = agora or timezone.now()
    resultado = {"publicadas": [], "travadas": []}
    vencidas = Grade.objects.filter(
        estado=Grade.Estado.RASCUNHO, data_publicacao__lte=agora, publicacao_travada_em__isnull=True
    ).order_by("data_publicacao")
    for grade in vencidas:
        try:
            publicar(grade)
            resultado["publicadas"].append(grade.pk)
        except RestricoesQuebradas as exc:
            Grade.objects.filter(pk=grade.pk).update(publicacao_travada_em=agora)
            resultado["travadas"].append(grade.pk)
            try:
                avisar_publicacao_travada(grade, exc.conflitos)
            except Exception:  # e-mail fora do ar não deve parar a tarefa
                log.exception("Falha ao enviar e-mail de publicação travada (grade %s)", grade.pk)
    return resultado
