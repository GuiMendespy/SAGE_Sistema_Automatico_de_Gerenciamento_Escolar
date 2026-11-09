"""Detecção de restrições quebradas numa grade.

Nenhuma restrição bloqueia: o resultado serve para avisar o administrador e para impedir a
publicação automática de uma grade com restrições quebradas.

Turmas juntas: aulas no mesmo horário com o mesmo professor, a mesma disciplina e o mesmo local
(ou ambas sem local) são tratadas como uma aula conjunta, não como "professor em dois lugares".
"""

from collections import defaultdict

from .models import Aula, IndisponibilidadeLocal, IndisponibilidadeProfessor, Restricoes

DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"]


def _quando(aula):
    return f"{DIAS[aula.dia]} {aula.horario.inicio:%H:%M}"


def _nome_turma(aula):
    return f"{aula.turma.nome} ({aula.grupo.nome})" if aula.grupo_id else aula.turma.nome


def _turmas(aulas):
    return ", ".join(sorted({_nome_turma(a) for a in aulas}))


def detectar(grade):
    """Devolve a lista de conflitos: {tipo, mensagem, aulas: [ids]}."""
    r = Restricoes.da_grade(grade)
    aulas = list(
        Aula.objects.filter(grade=grade).select_related("turma", "grupo", "disciplina", "professor", "local", "horario")
    )
    conflitos = []

    def add(tipo, mensagem, lista):
        conflitos.append({"tipo": tipo, "mensagem": mensagem, "aulas": sorted(a.id for a in lista)})

    por_slot = defaultdict(list)
    for a in aulas:
        por_slot[(a.dia, a.horario_id)].append(a)

    for slot_aulas in por_slot.values():
        exemplo = slot_aulas[0]

        # Professor
        por_prof = defaultdict(list)
        for a in slot_aulas:
            if a.professor_id:
                por_prof[a.professor_id].append(a)
        for lista in por_prof.values():
            if len(lista) < 2:
                continue
            nome = lista[0].professor.nome
            combinacoes = defaultdict(list)  # (disciplina, local) -> aulas conjuntas
            for a in lista:
                combinacoes[(a.disciplina_id, a.local_id)].append(a)
            if len(combinacoes) > 1 and r.professor_dois_lugares:
                add(
                    "professor_dois_lugares",
                    f"{nome} está em dois lugares na {_quando(exemplo)} ({_turmas(lista)}).",
                    lista,
                )
            if not r.turmas_juntas_permitido:
                for juntas in combinacoes.values():
                    if len({a.turma_id for a in juntas}) > 1:
                        add(
                            "turmas_juntas",
                            f"Turmas juntas com {nome} na {_quando(exemplo)} ({_turmas(juntas)}), "
                            "mas turmas juntas não estão permitidas.",
                            juntas,
                        )

        # Local (uma aula conjunta ocupando o mesmo local não conta como ocupação dupla)
        if r.local_duplo:
            por_local = defaultdict(list)
            for a in slot_aulas:
                if a.local_id:
                    por_local[a.local_id].append(a)
            for lista in por_local.values():
                if len({(a.professor_id, a.disciplina_id) for a in lista}) > 1:
                    add(
                        "local_duplo",
                        f"{lista[0].local.nome} está ocupado mais de uma vez na {_quando(exemplo)} ({_turmas(lista)}).",
                        lista,
                    )

    # Indisponibilidades
    indisp_prof = set(
        IndisponibilidadeProfessor.objects.filter(grade=grade).values_list("professor_id", "dia", "horario_id")
    )
    indisp_local = set(IndisponibilidadeLocal.objects.filter(grade=grade).values_list("local_id", "dia", "horario_id"))
    for a in aulas:
        if a.professor_id and (a.professor_id, a.dia, a.horario_id) in indisp_prof:
            add(
                "professor_indisponivel",
                f"{a.professor.nome} está indisponível na {_quando(a)} ({_nome_turma(a)}).",
                [a],
            )
        if a.local_id and (a.local_id, a.dia, a.horario_id) in indisp_local:
            add("local_indisponivel", f"{a.local.nome} está indisponível na {_quando(a)} ({_nome_turma(a)}).", [a])

    return conflitos


def conflitos_da_aula(grade, aula_id):
    return [c for c in detectar(grade) if aula_id in c["aulas"]]
