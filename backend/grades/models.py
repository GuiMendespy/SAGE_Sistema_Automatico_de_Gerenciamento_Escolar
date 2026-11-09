from datetime import datetime, timedelta

from django.core.validators import RegexValidator
from django.db import models

from contas.models import Escola


class Turno(models.TextChoices):
    MANHA = "manha", "Manhã"
    TARDE = "tarde", "Tarde"
    NOITE = "noite", "Noite"


class DaEscola(models.Model):
    """Base de toda tabela com dados da escola: sempre tem escola_id (isolamento)."""

    escola = models.ForeignKey(Escola, on_delete=models.CASCADE, related_name="+")

    class Meta:
        abstract = True


class Local(DaEscola):
    nome = models.CharField("nome", max_length=120)

    class Meta:
        verbose_name = "local"
        verbose_name_plural = "locais"
        ordering = ["nome"]
        constraints = [models.UniqueConstraint(fields=["escola", "nome"], name="local_nome_unico")]

    def __str__(self):
        return self.nome


class Horario(DaEscola):
    """Um horário da semana padrão da escola: uma aula ou um intervalo (recreio)."""

    turno = models.CharField("turno", max_length=10, choices=Turno.choices)
    inicio = models.TimeField("início")
    duracao_minutos = models.PositiveSmallIntegerField("duração (min)")
    intervalo = models.BooleanField("intervalo", default=False)

    class Meta:
        verbose_name = "horário"
        verbose_name_plural = "horários"
        ordering = ["inicio"]

    @property
    def fim(self):
        return (datetime.combine(datetime.min, self.inicio) + timedelta(minutes=self.duracao_minutos)).time()

    def __str__(self):
        return f"{self.get_turno_display()} {self.inicio:%H:%M}–{self.fim:%H:%M}"


class Grade(DaEscola):
    class Estado(models.TextChoices):
        RASCUNHO = "rascunho", "Rascunho"
        PUBLICADA = "publicada", "Publicada"
        ARQUIVADA = "arquivada", "Arquivada"

    nome = models.CharField("nome", max_length=120)
    estado = models.CharField("estado", max_length=12, choices=Estado.choices, default=Estado.RASCUNHO)
    data_publicacao = models.DateTimeField("publicar automaticamente em", null=True, blank=True)
    publicada_em = models.DateTimeField("publicada em", null=True, blank=True)
    # Preenchido quando a publicação automática não ocorreu por haver restrições quebradas (e-mail já enviado).
    publicacao_travada_em = models.DateTimeField("publicação automática travada em", null=True, blank=True)
    # Incrementada a cada alteração; usada para avisar sobre edição simultânea.
    versao = models.PositiveIntegerField(default=1)
    criada_em = models.DateTimeField(auto_now_add=True)
    atualizada_em = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "grade"
        verbose_name_plural = "grades"
        ordering = ["-criada_em"]
        constraints = [
            models.UniqueConstraint(
                fields=["escola"], condition=models.Q(estado="publicada"), name="uma_publicada_por_escola"
            ),
        ]

    def __str__(self):
        return self.nome

    @property
    def editavel(self):
        return self.estado == self.Estado.RASCUNHO


class DaGrade(DaEscola):
    grade = models.ForeignKey(Grade, on_delete=models.CASCADE, related_name="+")

    class Meta:
        abstract = True


class Turma(DaGrade):
    nome = models.CharField("nome", max_length=120)

    class Meta:
        ordering = ["nome"]
        constraints = [models.UniqueConstraint(fields=["grade", "nome"], name="turma_nome_unico")]

    def __str__(self):
        return self.nome


class Grupo(DaGrade):
    turma = models.ForeignKey(Turma, on_delete=models.CASCADE, related_name="grupos")
    nome = models.CharField("nome", max_length=60)

    class Meta:
        ordering = ["nome"]
        constraints = [models.UniqueConstraint(fields=["turma", "nome"], name="grupo_nome_unico")]

    def __str__(self):
        return f"{self.turma} — {self.nome}"


class Professor(DaGrade):
    nome = models.CharField("nome", max_length=150)

    class Meta:
        verbose_name_plural = "professores"
        ordering = ["nome"]
        constraints = [models.UniqueConstraint(fields=["grade", "nome"], name="professor_nome_unico")]

    def __str__(self):
        return self.nome


cor_hex = RegexValidator(r"^#[0-9a-fA-F]{6}$", "Use uma cor no formato #RRGGBB.")


class Disciplina(DaGrade):
    nome = models.CharField("nome", max_length=120)
    cor = models.CharField("cor", max_length=7, default="#6366f1", validators=[cor_hex])

    class Meta:
        ordering = ["nome"]
        constraints = [models.UniqueConstraint(fields=["grade", "nome"], name="disciplina_nome_unico")]

    def __str__(self):
        return self.nome


class Carga(DaGrade):
    """Quantas aulas por semana uma disciplina tem numa turma."""

    turma = models.ForeignKey(Turma, on_delete=models.CASCADE, related_name="cargas")
    disciplina = models.ForeignKey(Disciplina, on_delete=models.CASCADE, related_name="cargas")
    aulas_semana = models.PositiveSmallIntegerField("aulas por semana")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["turma", "disciplina"], name="carga_unica")]


class Aula(DaGrade):
    """Um bloco = um horário de aula. Aula dupla = dois blocos seguidos."""

    class Dia(models.IntegerChoices):
        SEGUNDA = 0, "Segunda"
        TERCA = 1, "Terça"
        QUARTA = 2, "Quarta"
        QUINTA = 3, "Quinta"
        SEXTA = 4, "Sexta"
        SABADO = 5, "Sábado"

    turma = models.ForeignKey(Turma, on_delete=models.CASCADE, related_name="aulas")
    grupo = models.ForeignKey(Grupo, on_delete=models.CASCADE, null=True, blank=True, related_name="aulas")
    disciplina = models.ForeignKey(Disciplina, on_delete=models.CASCADE, related_name="aulas")
    professor = models.ForeignKey(Professor, on_delete=models.SET_NULL, null=True, blank=True, related_name="aulas")
    local = models.ForeignKey(Local, on_delete=models.SET_NULL, null=True, blank=True, related_name="aulas")
    dia = models.PositiveSmallIntegerField("dia", choices=Dia.choices)
    horario = models.ForeignKey(Horario, on_delete=models.CASCADE, related_name="aulas")

    class Meta:
        ordering = ["dia", "horario__inicio", "grupo__nome"]
        indexes = [models.Index(fields=["grade", "dia", "horario"])]


class Restricoes(DaEscola):
    """Configuração de restrições de uma grade. Quebrar uma restrição gera aviso, nunca bloqueio."""

    grade = models.OneToOneField(Grade, on_delete=models.CASCADE, related_name="restricoes")
    professor_dois_lugares = models.BooleanField("avisar professor em dois lugares no mesmo horário", default=True)
    local_duplo = models.BooleanField("avisar local ocupado duas vezes no mesmo horário", default=True)
    turmas_juntas_permitido = models.BooleanField("permitir turmas juntas com o mesmo professor", default=False)

    class Meta:
        verbose_name = "restrições"
        verbose_name_plural = "restrições"

    @classmethod
    def da_grade(cls, grade):
        obj, _ = cls.objects.get_or_create(grade=grade, defaults={"escola_id": grade.escola_id})
        return obj


class IndisponibilidadeProfessor(DaGrade):
    professor = models.ForeignKey(Professor, on_delete=models.CASCADE, related_name="indisponibilidades")
    dia = models.PositiveSmallIntegerField(choices=Aula.Dia.choices)
    horario = models.ForeignKey(Horario, on_delete=models.CASCADE, related_name="+")

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["professor", "dia", "horario"], name="indisp_professor_unica")
        ]


class IndisponibilidadeLocal(DaGrade):
    local = models.ForeignKey(Local, on_delete=models.CASCADE, related_name="indisponibilidades")
    dia = models.PositiveSmallIntegerField(choices=Aula.Dia.choices)
    horario = models.ForeignKey(Horario, on_delete=models.CASCADE, related_name="+")

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["grade", "local", "dia", "horario"], name="indisp_local_unica")
        ]
