from django.db import IntegrityError, transaction
from django.db.models import F
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.permissions import SAFE_METHODS
from rest_framework.response import Response

from contas.permissions import EhAdministrador

from . import ciclo
from .conflitos import conflitos_da_aula, detectar
from .models import (
    Aula,
    Carga,
    Disciplina,
    Grade,
    Grupo,
    Horario,
    IndisponibilidadeLocal,
    IndisponibilidadeProfessor,
    Local,
    Professor,
    Restricoes,
    Turma,
)
from .serializers import (
    AulaSerializer,
    CargaSerializer,
    DisciplinaSerializer,
    GradeSerializer,
    GrupoSerializer,
    HorarioSerializer,
    IndisponibilidadeLocalSerializer,
    IndisponibilidadeProfessorSerializer,
    LocalSerializer,
    ProfessorSerializer,
    RestricoesSerializer,
    TurmaSerializer,
)


class GradeAlterada(APIException):
    """Edição simultânea: a grade mudou desde que o cliente a abriu (cabeçalho X-Grade-Versao)."""

    status_code = status.HTTP_409_CONFLICT
    default_code = "grade_alterada"

    def __init__(self, versao):
        super().__init__(
            {
                "codigo": "grade_alterada",
                "versao": versao,
                "detail": "Esta grade foi alterada por outro administrador desde que você a abriu.",
            }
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

    def perform_destroy(self, instance):
        # Em uso na grade publicada: bloqueado. Só em rascunhos/arquivadas: as aulas ficam "sem local".
        if Aula.objects.filter(local=instance, grade__estado=Grade.Estado.PUBLICADA).exists():
            raise ValidationError(
                {"detail": ["Este local está em uso na grade publicada. Libere esses horários antes de excluí-lo."]}
            )
        instance.delete()


class HorarioViewSet(DaEscolaViewSet):
    model = Horario
    serializer_class = HorarioSerializer

    def get_queryset(self):
        return super().get_queryset().order_by("inicio")

    def perform_destroy(self, instance):
        if instance.aulas.filter(grade__estado=Grade.Estado.PUBLICADA).exists():
            raise ValidationError(
                {"detail": ["Este horário tem aulas na grade publicada e não pode ser excluído."]}
            )
        instance.delete()  # remove junto as aulas deste horário em rascunhos e arquivadas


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

    def _resposta(self, grade, codigo=status.HTTP_200_OK):
        return Response(GradeSerializer(grade, context=self.get_serializer_context()).data, status=codigo)

    @action(detail=True, methods=["post"])
    def copiar(self, request, pk=None):
        """Cria um rascunho a partir desta grade (publicada, rascunho ou arquivada)."""
        nome = (request.data.get("nome") or "").strip()
        if not nome:
            raise ValidationError({"nome": ["Informe o nome da nova grade."]})
        return self._resposta(ciclo.copiar(self.get_object(), nome), status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def publicar(self, request, pk=None):
        """Publica agora. Com restrições quebradas responde 409 + conflitos, a menos que `forcar` seja true."""
        grade = self.get_object()
        if grade.estado != Grade.Estado.RASCUNHO:
            raise ValidationError({"detail": ["Só rascunhos podem ser publicados. Faça uma cópia desta grade."]})
        try:
            grade = ciclo.publicar(grade, forcar=bool(request.data.get("forcar")))
        except ciclo.RestricoesQuebradas as exc:
            return Response(
                {
                    "codigo": "restricoes_quebradas",
                    "detail": "A grade tem restrições quebradas.",
                    "conflitos": exc.conflitos,
                },
                status=status.HTTP_409_CONFLICT,
            )
        return self._resposta(grade)

    @action(detail=True, methods=["post"])
    def agendar(self, request, pk=None):
        """Define (ou remove, com null) a data de publicação automática."""
        grade = self.get_object()
        if grade.estado != Grade.Estado.RASCUNHO:
            raise ValidationError({"detail": ["Só rascunhos podem ter publicação agendada."]})
        campo = serializers.DateTimeField(allow_null=True)
        data = campo.run_validation(request.data.get("data_publicacao"))
        if data and data <= timezone.now():
            raise ValidationError({"data_publicacao": ["Escolha uma data no futuro."]})
        grade.data_publicacao = data
        grade.publicacao_travada_em = None
        grade.save(update_fields=["data_publicacao", "publicacao_travada_em", "atualizada_em"])
        return self._resposta(grade)


class DaGradeViewSet(DaEscolaViewSet):
    """CRUD de dados de uma grade: /api/grades/<grade_id>/<recurso>."""

    http_method_names = ["get", "post", "patch", "delete"]

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)  # verifica permissão e define request.escola
        self.grade = get_object_or_404(Grade, pk=self.kwargs["grade_id"], escola=request.escola)
        if request.method not in SAFE_METHODS:
            if not self.grade.editavel:
                raise GradeNaoEditavel()
            # O último a salvar vence, mas avisa antes se a grade mudou desde que foi aberta.
            versao_cliente = request.headers.get("X-Grade-Versao")
            if versao_cliente and request.headers.get("X-Forcar") != "1" and versao_cliente.strip() != str(self.grade.versao):
                raise GradeAlterada(self.grade.versao)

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


class AulaViewSet(DaGradeViewSet):
    """Ao criar ou alterar uma aula, a resposta traz `conflitos`: restrições quebradas que a envolvem."""

    model = Aula
    serializer_class = AulaSerializer

    def _com_conflitos(self, resposta):
        if resposta.status_code < 300 and isinstance(resposta.data, dict) and "id" in resposta.data:
            resposta.data["conflitos"] = conflitos_da_aula(self.grade, resposta.data["id"])
        return resposta

    def create(self, request, *args, **kwargs):
        return self._com_conflitos(super().create(request, *args, **kwargs))

    def update(self, request, *args, **kwargs):
        return self._com_conflitos(super().update(request, *args, **kwargs))


class RestricoesViewSet(DaGradeViewSet):
    """GET/PATCH /api/grades/<id>/restricoes (uma configuração por grade)."""

    model = Restricoes
    serializer_class = RestricoesSerializer

    def get_object(self):
        return Restricoes.da_grade(self.grade)

    def obter(self, request, *args, **kwargs):
        return Response(self.get_serializer(self.get_object()).data)

    def alterar(self, request, *args, **kwargs):
        serializer = self.get_serializer(self.get_object(), data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        self.marcar_alteracao()
        return Response(serializer.data)


class IndisponibilidadeViewSet(DaGradeViewSet):
    """POST cria (idempotente); DELETE remove. Usado para marcar/desmarcar células."""

    http_method_names = ["get", "post", "delete"]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        obj, criado = self.model.objects.get_or_create(
            escola=request.escola, grade=self.grade, **serializer.validated_data
        )
        if criado:
            self.marcar_alteracao()
        codigo = status.HTTP_201_CREATED if criado else status.HTTP_200_OK
        return Response(self.get_serializer(obj).data, status=codigo)


class IndisponibilidadeProfessorViewSet(IndisponibilidadeViewSet):
    model = IndisponibilidadeProfessor
    serializer_class = IndisponibilidadeProfessorSerializer


class IndisponibilidadeLocalViewSet(IndisponibilidadeViewSet):
    model = IndisponibilidadeLocal
    serializer_class = IndisponibilidadeLocalSerializer


class ConflitosViewSet(DaGradeViewSet):
    model = Aula
    http_method_names = ["get"]

    def list(self, request, *args, **kwargs):
        return Response(detectar(self.grade))
