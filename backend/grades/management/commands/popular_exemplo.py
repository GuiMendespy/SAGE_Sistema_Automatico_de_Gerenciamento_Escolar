"""Cria uma escola de demonstração para testar o sistema pela interface.

    docker compose exec backend python manage.py popular_exemplo

Login: demo@exemplo.com / demo12345!  (rodar de novo apaga e recria a escola de demonstração)
"""

from datetime import time

from django.core.management.base import BaseCommand
from django.db import transaction

from contas.models import Administrador, Escola, Usuario
from grades.models import Aula, Carga, Disciplina, Grade, Grupo, Horario, Local, Professor, Turma

EMAIL = "demo@exemplo.com"
SENHA = "demo12345!"

DISCIPLINAS = [
    ("Matemática", "#2563eb", 5, "Ana Lima"),
    ("Português", "#dc2626", 5, "Bruno Costa"),
    ("História", "#d97706", 2, "Carla Dias"),
    ("Geografia", "#16a34a", 2, "Carla Dias"),
    ("Física", "#7c3aed", 3, "Diego Rocha"),
    ("Química", "#db2777", 3, "Elisa Martins"),
    ("Inglês", "#0891b2", 2, "Fábio Nunes"),
    ("Ed. Física", "#65a30d", 2, "Gabi Souza"),
]


class Command(BaseCommand):
    help = "Cria (ou recria) a escola de demonstração com uma grade parcialmente montada."

    @transaction.atomic
    def handle(self, *args, **opts):
        Usuario.objects.filter(email=EMAIL).delete()
        Escola.objects.filter(slug="escola-exemplo").delete()

        usuario = Usuario.objects.create_user(email=EMAIL, password=SENHA, nome="Diretora Demo")
        escola = Escola.objects.create(nome="Escola Exemplo", slug="escola-exemplo")
        Administrador.objects.create(escola=escola, usuario=usuario, papel=Administrador.Papel.PRINCIPAL)

        aulas_manha = []
        for i, (h, m) in enumerate([(7, 0), (7, 50), (8, 40), (9, 50), (10, 40), (11, 30)]):
            if i == 3:
                Horario.objects.create(escola=escola, turno="manha", inicio=time(9, 30), duracao_minutos=20, intervalo=True)
            aulas_manha.append(Horario.objects.create(escola=escola, turno="manha", inicio=time(h, m), duracao_minutos=50))
        for h, m in [(13, 0), (13, 50), (14, 40)]:
            Horario.objects.create(escola=escola, turno="tarde", inicio=time(h, m), duracao_minutos=50)

        locais = [Local.objects.create(escola=escola, nome=n) for n in ["Sala 1", "Sala 2", "Laboratório", "Quadra"]]
        grade = Grade.objects.create(escola=escola, nome="2027.1")
        kw = {"escola": escola, "grade": grade}

        turmas = [Turma.objects.create(nome=n, **kw) for n in ["1º Ano A", "1º Ano B"]]
        g1 = Grupo.objects.create(turma=turmas[0], nome="Grupo 1", **kw)
        g2 = Grupo.objects.create(turma=turmas[0], nome="Grupo 2", **kw)
        profs = {}
        discs = {}
        for nome, cor, carga, prof in DISCIPLINAS:
            discs[nome] = Disciplina.objects.create(nome=nome, cor=cor, **kw)
            if prof not in profs:
                profs[prof] = Professor.objects.create(nome=prof, **kw)
            for t in turmas:
                Carga.objects.create(turma=t, disciplina=discs[nome], aulas_semana=carga, **kw)

        def aula(turma, disc, dia, h, local=None, grupo=None):
            prof = profs[next(p for n, _, _, p in DISCIPLINAS if n == disc)]
            Aula.objects.create(
                turma=turma, disciplina=discs[disc], professor=prof, local=local,
                dia=dia, horario=aulas_manha[h], grupo=grupo, **kw,
            )

        a, b = turmas
        # Segunda: aula dupla de Matemática no 1º A; Português no 1º B
        aula(a, "Matemática", 0, 0, locais[0])
        aula(a, "Matemática", 0, 1, locais[0])
        aula(b, "Português", 0, 0, locais[1])
        aula(b, "Português", 0, 1, locais[1])
        # Terça: grupos do 1º A em laboratório e sala ao mesmo tempo
        aula(a, "Física", 1, 2, locais[2], grupo=g1)
        aula(a, "Química", 1, 2, locais[0], grupo=g2)
        aula(b, "História", 1, 2)  # sem local (aparece destacado)

        self.stdout.write(self.style.SUCCESS(f"Escola de demonstração criada. Login: {EMAIL} / {SENHA}"))
