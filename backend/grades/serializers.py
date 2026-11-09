from datetime import datetime, timedelta

from rest_framework import serializers

from .models import Carga, Disciplina, Grade, Grupo, Horario, Local, Professor, Turma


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
        return attrs


class GradeSerializer(EscopoSerializer):
    editavel = serializers.BooleanField(read_only=True)

    class Meta:
        model = Grade
        fields = ["id", "nome", "estado", "editavel", "data_publicacao", "publicada_em", "versao", "criada_em"]
        read_only_fields = ["estado", "data_publicacao", "publicada_em", "versao", "criada_em"]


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
