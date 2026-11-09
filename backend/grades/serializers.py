from datetime import datetime, timedelta

from django.db import models
from rest_framework import serializers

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


def _tem_campo(model, nome):
    return any(f.name == nome for f in model._meta.get_fields())


class EscopoSerializer(serializers.ModelSerializer):
    """Restringe toda chave estrangeira à escola (e à grade) da requisição.

    Impede que um id de outra escola ou de outra grade seja aceito.
    """

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        escola = self.context.get("escola")
        grade = self.context.get("grade")
        for campo in self.fields.values():
            qs = getattr(campo, "queryset", None)
            if qs is None:
                continue
            model = qs.model
            if grade is not None and _tem_campo(model, "grade"):
                campo.queryset = qs.filter(grade=grade)
            elif escola is not None and _tem_campo(model, "escola"):
                campo.queryset = qs.filter(escola=escola)


class LocalSerializer(EscopoSerializer):
    class Meta:
        model = Local
        fields = ["id", "nome"]


class HorarioSerializer(EscopoSerializer):
    inicio = serializers.TimeField(format="%H:%M")
    fim = serializers.SerializerMethodField()

    class Meta:
        model = Horario
        fields = ["id", "turno", "inicio", "duracao_minutos", "fim", "intervalo"]

    def get_fim(self, obj):
        return obj.fim.strftime("%H:%M")

    def validate_duracao_minutos(self, value):
        if not 5 <= value <= 300:
            raise serializers.ValidationError("A duração deve estar entre 5 e 300 minutos.")
        return value

    def validate(self, attrs):
        turno = attrs.get("turno", getattr(self.instance, "turno", None))
        inicio = attrs.get("inicio", getattr(self.instance, "inicio", None))
        duracao = attrs.get("duracao_minutos", getattr(self.instance, "duracao_minutos", None))
        ini = datetime.combine(datetime.min, inicio)
        fim = ini + timedelta(minutes=duracao)
        if fim.date() != ini.date():
            raise serializers.ValidationError({"inicio": "O horário não pode passar da meia-noite."})
        outros = Horario.objects.filter(escola=self.context["escola"], turno=turno)
        if self.instance:
            outros = outros.exclude(pk=self.instance.pk)
        for h in outros:
            h_ini = datetime.combine(datetime.min, h.inicio)
            h_fim = h_ini + timedelta(minutes=h.duracao_minutos)
            if ini < h_fim and h_ini < fim:
                raise serializers.ValidationError(
                    {"inicio": f"Sobrepõe o horário {h.inicio:%H:%M}–{h.fim:%H:%M} do mesmo turno."}
                )
        if self.instance and attrs.get("intervalo") and self.instance.aulas.exists():
            raise serializers.ValidationError({"intervalo": "Há aulas neste horário; não dá para transformá-lo em intervalo."})
        return attrs


class GradeSerializer(EscopoSerializer):
    editavel = serializers.BooleanField(read_only=True)

    class Meta:
        model = Grade
        fields = [
            "id",
            "nome",
            "estado",
            "editavel",
            "data_publicacao",
            "publicacao_travada_em",
            "publicada_em",
            "versao",
            "criada_em",
        ]
        read_only_fields = [
            "estado",
            "data_publicacao",
            "publicacao_travada_em",
            "publicada_em",
            "versao",
            "criada_em",
        ]


class TurmaSerializer(EscopoSerializer):
    class Meta:
        model = Turma
        fields = ["id", "nome"]


class GrupoSerializer(EscopoSerializer):
    class Meta:
        model = Grupo
        fields = ["id", "turma", "nome"]


class ProfessorSerializer(EscopoSerializer):
    class Meta:
        model = Professor
        fields = ["id", "nome"]


class DisciplinaSerializer(EscopoSerializer):
    class Meta:
        model = Disciplina
        fields = ["id", "nome", "cor"]


class CargaSerializer(EscopoSerializer):
    class Meta:
        model = Carga
        fields = ["id", "turma", "disciplina", "aulas_semana"]
        validators = []  # a unicidade (turma, disciplina) é tratada como "upsert" na view

    def validate_aulas_semana(self, value):
        if value > 60:
            raise serializers.ValidationError("No máximo 60 aulas por semana.")
        return value


class AulaSerializer(EscopoSerializer):
    class Meta:
        model = Aula
        fields = ["id", "turma", "grupo", "disciplina", "professor", "local", "dia", "horario"]

    def validate(self, attrs):
        def atual(campo):
            return attrs[campo] if campo in attrs else getattr(self.instance, campo, None)

        turma, grupo, dia, horario = atual("turma"), atual("grupo"), atual("dia"), atual("horario")
        if horario.intervalo:
            raise serializers.ValidationError({"horario": "Não é possível colocar aula num intervalo."})
        if grupo is not None and grupo.turma_id != turma.id:
            raise serializers.ValidationError({"grupo": "Este grupo não pertence à turma."})

        # Uma turma não pode ter duas aulas no mesmo horário, exceto grupos diferentes.
        mesmas = Aula.objects.filter(turma=turma, dia=dia, horario=horario)
        if self.instance:
            mesmas = mesmas.exclude(pk=self.instance.pk)
        if grupo is None:
            ocupado = mesmas.exists()
        else:
            ocupado = mesmas.filter(models.Q(grupo__isnull=True) | models.Q(grupo=grupo)).exists()
        if ocupado:
            quem = f"{turma.nome} ({grupo.nome})" if grupo else turma.nome
            raise serializers.ValidationError({"detail": f"{quem} já tem aula neste horário."})
        return attrs


class RestricoesSerializer(EscopoSerializer):
    class Meta:
        model = Restricoes
        fields = ["professor_dois_lugares", "local_duplo", "turmas_juntas_permitido"]


class IndisponibilidadeProfessorSerializer(EscopoSerializer):
    class Meta:
        model = IndisponibilidadeProfessor
        fields = ["id", "professor", "dia", "horario"]
        validators = []


class IndisponibilidadeLocalSerializer(EscopoSerializer):
    class Meta:
        model = IndisponibilidadeLocal
        fields = ["id", "local", "dia", "horario"]
        validators = []
