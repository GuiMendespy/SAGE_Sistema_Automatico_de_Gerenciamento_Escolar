from django.db import IntegrityError, transaction
from django.db.models import F
from django.shortcuts import get_object_or_404
from rest_framework import status, viewsets
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.permissions import SAFE_METHODS
from rest_framework.response import Response

from contas.permissions import EhAdministrador

from .models import Carga, Disciplina, Grade, Grupo, Horario, Local, Professor, Turma
from .serializers import (
    CargaSerializer,
    DisciplinaSerializer,
    GradeSerializer,
    GrupoSerializer,
    HorarioSerializer,
    LocalSerializer,
    ProfessorSerializer,
    TurmaSerializer,
)


class GradeNaoEditavel(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "Esta grade não pode ser editada: apenas rascunhos são editáveis. Faça uma cópia para alterá-la."
    default_code = "grade_nao_editavel"


def salvar_com_unicidade(salvar):
    """Converte violação de unicidade (nome repetido) em erro 400 legível."""
    try:
        with transaction.atomic():
            return salvar()
    except IntegrityError:
        raise ValidationError({"nome": ["Já existe um item com esse nome."]})


class DaEscolaViewSet(viewsets.ModelViewSet):
    """CRUD de dados da escola. Toda consulta é filtrada por request.escola."""

    permission_classes = [EhAdministrador]
    model = None

    def get_queryset(self):
        return self.model.objects.filter(escola=self.request.escola)

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["escola"] = getattr(self.request, "escola", None)
        return ctx

    def perform_create(self, serializer):
        salvar_com_unicidade(lambda: serializer.save(escola=self.request.escola))

    def perform_update(self, serializer):
        salvar_com_unicidade(serializer.save)


class LocalViewSet(DaEscolaViewSet):
    model = Local
    serializer_class = LocalSerializer


class HorarioViewSet(DaEscolaViewSet):
    model = Horario
    serializer_class = HorarioSerializer

    def get_queryset(self):
        return super().get_queryset().order_by("inicio")


class GradeViewSet(DaEscolaViewSet):
    model = Grade
    serializer_class = GradeSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def perform_update(self, serializer):
        if not serializer.instance.editavel:
            raise GradeNaoEditavel()
        super().perform_update(serializer)

    def perform_destroy(self, instance):
        if instance.estado == Grade.Estado.PUBLICADA:
            raise ValidationError({"detail": ["A grade publicada não pode ser excluída."]})
        instance.delete()


class DaGradeViewSet(DaEscolaViewSet):
    """CRUD de dados de uma grade: /api/grades/<grade_id>/<recurso>."""

    http_method_names = ["get", "post", "patch", "delete"]

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)  # verifica permissão e define request.escola
        self.grade = get_object_or_404(Grade, pk=self.kwargs["grade_id"], escola=request.escola)
        if request.method not in SAFE_METHODS and not self.grade.editavel:
            raise GradeNaoEditavel()

    def get_queryset(self):
        return super().get_queryset().filter(grade=self.grade)

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["grade"] = getattr(self, "grade", None)
        return ctx

    def marcar_alteracao(self):
        Grade.objects.filter(pk=self.grade.pk).update(versao=F("versao") + 1)

    def perform_create(self, serializer):
        salvar_com_unicidade(lambda: serializer.save(escola=self.request.escola, grade=self.grade))
        self.marcar_alteracao()

    def perform_update(self, serializer):
        super().perform_update(serializer)
        self.marcar_alteracao()

    def perform_destroy(self, instance):
        instance.delete()
        self.marcar_alteracao()


class TurmaViewSet(DaGradeViewSet):
    model = Turma
    serializer_class = TurmaSerializer


class GrupoViewSet(DaGradeViewSet):
    model = Grupo
    serializer_class = GrupoSerializer


class ProfessorViewSet(DaGradeViewSet):
    model = Professor
    serializer_class = ProfessorSerializer


class DisciplinaViewSet(DaGradeViewSet):
    model = Disciplina
    serializer_class = DisciplinaSerializer


class CargaViewSet(DaGradeViewSet):
    """POST faz "upsert" por (turma, disciplina); aulas_semana = 0 remove a carga."""

    model = Carga
    serializer_class = CargaSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        dados = serializer.validated_data
        existente = Carga.objects.filter(grade=self.grade, turma=dados["turma"], disciplina=dados["disciplina"]).first()
        if dados["aulas_semana"] == 0:
            if existente:
                existente.delete()
                self.marcar_alteracao()
            return Response(status=status.HTTP_204_NO_CONTENT)
        if existente:
            existente.aulas_semana = dados["aulas_semana"]
            existente.save(update_fields=["aulas_semana"])
            carga, codigo = existente, status.HTTP_200_OK
        else:
            carga = Carga.objects.create(escola=self.request.escola, grade=self.grade, **dados)
            codigo = status.HTTP_201_CREATED
        self.marcar_alteracao()
        return Response(CargaSerializer(carga, context=self.get_serializer_context()).data, status=codigo)
