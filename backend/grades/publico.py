"""Consulta pública (sem login) da grade publicada e exportações."""

from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from contas.models import Escola
from contas.permissions import EhAdministrador

from . import exportacao
from .models import Aula, Disciplina, Grade, Grupo, Horario, Local, Professor, Turma
from .serializers import (
    AulaSerializer,
    DisciplinaSerializer,
    GrupoSerializer,
    HorarioSerializer,
    LocalSerializer,
    ProfessorSerializer,
    TurmaSerializer,
)


def _lista(serializer, qs):
    return serializer(qs, many=True).data


class PublicoView(APIView):
    """GET /api/publico/<slug>: a grade publicada da escola, com tudo para montar as visões."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request, slug):
        escola = get_object_or_404(Escola, slug=slug)
        grade = Grade.objects.filter(escola=escola, estado=Grade.Estado.PUBLICADA).first()
        dados = {"escola": {"nome": escola.nome, "slug": escola.slug}, "grade": None}
        if grade:
            dados["grade"] = {"nome": grade.nome, "publicada_em": grade.publicada_em}
            dados.update(
                horarios=_lista(HorarioSerializer, Horario.objects.filter(escola=escola).order_by("inicio")),
                locais=_lista(LocalSerializer, Local.objects.filter(escola=escola)),
                turmas=_lista(TurmaSerializer, Turma.objects.filter(grade=grade)),
                grupos=_lista(GrupoSerializer, Grupo.objects.filter(grade=grade)),
                professores=_lista(ProfessorSerializer, Professor.objects.filter(grade=grade)),
                disciplinas=_lista(DisciplinaSerializer, Disciplina.objects.filter(grade=grade)),
                aulas=_lista(AulaSerializer, Aula.objects.filter(grade=grade)),
            )
        return Response(dados)


def responder_exportacao(grade, params):
    """Parâmetros: visao (turma|professor|local), formato (pdf|xlsx|csv), ids ("todos" ou "1,2,3")."""
    visao = params.get("visao", "turma")
    formato = params.get("formato", "pdf")
    if visao not in exportacao.VISOES:
        raise ValidationError({"visao": ["Use turma, professor ou local."]})
    if formato not in exportacao.FORMATOS:
        raise ValidationError({"formato": ["Use pdf, xlsx ou csv."]})
    bruto = params.get("ids", "todos")
    try:
        ids = None if bruto in ("", "todos") else {int(x) for x in bruto.split(",")}
    except ValueError:
        raise ValidationError({"ids": ["Lista de ids inválida."]})

    conteudo = exportacao.gerar(grade, visao, formato, ids)
    unico = None
    if ids is not None and len(ids) == 1:
        item = next((i for i in exportacao.itens_da_visao(grade, visao) if i.pk in ids), None)
        unico = item.nome if item else None
    nome = exportacao.nome_arquivo(grade, visao, formato, 1 if unico else 2, unico)
    resp = HttpResponse(conteudo, content_type=exportacao.FORMATOS[formato][0])
    resp["Content-Disposition"] = f'attachment; filename="{nome}"'
    return resp


class ExportarPublicoView(APIView):
    """GET /api/publico/<slug>/exportar: exporta a visão atual da grade publicada."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request, slug):
        grade = get_object_or_404(Grade, escola__slug=slug, estado=Grade.Estado.PUBLICADA)
        return responder_exportacao(grade, request.query_params)


class ExportarGradeView(APIView):
    """GET /api/grades/<id>/exportar: exportação em lote pelo administrador (qualquer estado)."""

    permission_classes = [EhAdministrador]

    def get(self, request, grade_id):
        grade = get_object_or_404(Grade, pk=grade_id, escola=request.escola)
        return responder_exportacao(grade, request.query_params)
