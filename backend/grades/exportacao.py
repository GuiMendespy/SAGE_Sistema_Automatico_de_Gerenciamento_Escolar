"""Exportação de grades em CSV, Excel e PDF, por visão (turma, professor ou local).

Cada item exportado (uma turma, um professor ou um local) vira:
- CSV: um bloco de linhas no mesmo arquivo (coluna com o nome do item);
- Excel: uma aba;
- PDF: uma página.
Grupos de uma turma no mesmo horário aparecem lado a lado na mesma célula (separados por " | ").
"""

import csv
import io
import re
from dataclasses import dataclass, field

from django.utils import timezone
from django.utils.text import slugify

from .models import Aula, Grade, Horario, Local, Professor, Turma

DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"]
TURNOS = {"manha": "Manhã", "tarde": "Tarde", "noite": "Noite"}
VISOES = {"turma": "Turma", "professor": "Professor", "local": "Local"}
FORMATOS = {
    "csv": ("text/csv; charset=utf-8", "csv"),
    "xlsx": ("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xlsx"),
    "pdf": ("application/pdf", "pdf"),
}


@dataclass
class Celula:
    texto: str = ""
    cor: str | None = None  # cor da disciplina quando há uma única aula


@dataclass
class Linha:
    horario: str
    turno: str
    intervalo: bool
    celulas: list[Celula] = field(default_factory=list)


@dataclass
class Tabela:
    titulo: str
    linhas: list[Linha]


def itens_da_visao(grade: Grade, visao: str):
    if visao == "turma":
        return list(Turma.objects.filter(grade=grade))
    if visao == "professor":
        return list(Professor.objects.filter(grade=grade))
    if visao == "local":
        return list(Local.objects.filter(escola_id=grade.escola_id))
    raise ValueError("visão inválida")


def _texto_aula(a: Aula, visao: str) -> str:
    turma = f"{a.turma.nome}{f' ({a.grupo.nome})' if a.grupo_id else ''}"
    prof = a.professor.nome if a.professor_id else "sem professor"
    local = a.local.nome if a.local_id else "sem local"
    disc = f"{a.disciplina.nome}{f' ({a.grupo.nome})' if a.grupo_id else ''}"
    if visao == "turma":
        return f"{disc}\n{prof}\n{local}"
    if visao == "professor":
        return f"{turma}\n{a.disciplina.nome}\n{local}"
    return f"{turma}\n{a.disciplina.nome}\n{prof}"


def montar_tabelas(grade: Grade, visao: str, ids=None) -> tuple[list[Tabela], list[str]]:
    """Devolve as tabelas (uma por item) e os nomes dos dias incluídos."""
    itens = itens_da_visao(grade, visao)
    if ids is not None:
        itens = [i for i in itens if i.pk in ids]
    aulas = list(
        Aula.objects.filter(grade=grade)
        .select_related("turma", "grupo", "disciplina", "professor", "local", "horario")
        .order_by("turma__nome", "grupo__nome")
    )
    horarios = list(Horario.objects.filter(escola_id=grade.escola_id).order_by("inicio"))
    ordem_turno = list(TURNOS)
    horarios.sort(key=lambda h: (ordem_turno.index(h.turno), h.inicio))
    n_dias = 6 if any(a.dia == 5 for a in aulas) else 5
    campo = {"turma": "turma_id", "professor": "professor_id", "local": "local_id"}[visao]

    tabelas = []
    for item in itens:
        do_item = [a for a in aulas if getattr(a, campo) == item.pk]
        turnos_usados = {a.horario.turno for a in do_item} or {h.turno for h in horarios}
        linhas = []
        for h in horarios:
            if h.turno not in turnos_usados:
                continue
            rotulo = f"{h.inicio:%H:%M}–{h.fim:%H:%M}"
            if h.intervalo:
                linhas.append(Linha(rotulo, TURNOS[h.turno], True, [Celula("Intervalo")] * n_dias))
                continue
            celulas = []
            for dia in range(n_dias):
                no_slot = [a for a in do_item if a.dia == dia and a.horario_id == h.pk]
                celulas.append(
                    Celula(
                        " | ".join(_texto_aula(a, visao).replace("\n", " · ") for a in no_slot)
                        if len(no_slot) > 1
                        else (_texto_aula(no_slot[0], visao) if no_slot else ""),
                        no_slot[0].disciplina.cor if len(no_slot) == 1 else None,
                    )
                )
            linhas.append(Linha(rotulo, TURNOS[h.turno], False, celulas))
        tabelas.append(Tabela(f"{VISOES[visao]}: {item.nome}", linhas))
    return tabelas, DIAS[:n_dias]


def gerar(grade: Grade, visao: str, formato: str, ids=None) -> bytes:
    tabelas, dias = montar_tabelas(grade, visao, ids)
    cabecalho = f"{grade.escola.nome} — Grade {grade.nome}"
    return {"csv": _csv, "xlsx": _xlsx, "pdf": _pdf}[formato](cabecalho, tabelas, dias, visao)


def nome_arquivo(grade: Grade, visao: str, formato: str, tabelas_qtd: int, titulo_unico: str | None = None) -> str:
    base = f"grade-{grade.nome}-{titulo_unico if tabelas_qtd == 1 and titulo_unico else VISOES[visao].lower()}"
    # Nome só com ASCII (cabeçalho HTTP): "2027.1 / 1º A" -> "2027-1-1o-a"
    return f"{slugify(base.replace('.', '-'))}.{FORMATOS[formato][1]}"


# ---------- CSV ----------
def _csv(cabecalho, tabelas, dias, visao):
    buf = io.StringIO()
    w = csv.writer(buf, delimiter=";")  # ";" abre direto no Excel em português
    w.writerow([VISOES[visao], "Turno", "Horário", *dias])
    for t in tabelas:
        nome = t.titulo.split(": ", 1)[1]
        for l in t.linhas:
            w.writerow([nome, l.turno, l.horario, *[c.texto.replace("\n", " · ") for c in l.celulas]])
    return ("﻿" + buf.getvalue()).encode("utf-8")  # BOM: acentos corretos no Excel


# ---------- Excel ----------
def _texto_sobre(cor):
    n = int(cor[1:], 16)
    r, g, b = (n >> 16) & 255, (n >> 8) & 255, n & 255
    return "111827" if 0.299 * r + 0.587 * g + 0.114 * b > 150 else "FFFFFF"


def _xlsx(cabecalho, tabelas, dias, visao):
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side

    wb = Workbook()
    wb.remove(wb.active)
    fino = Side(style="thin", color="CBD5E1")
    borda = Border(left=fino, right=fino, top=fino, bottom=fino)
    usados = set()
    for t in tabelas:
        nome = re.sub(r"[\[\]:*?/\\]", "-", t.titulo.split(": ", 1)[1])[:28] or "Aba"
        base, n = nome, 2
        while nome.lower() in usados:
            nome = f"{base[:25]} {n}"
            n += 1
        usados.add(nome.lower())
        ws = wb.create_sheet(nome)
        ws["A1"] = cabecalho
        ws["A1"].font = Font(bold=True, size=13)
        ws["A2"] = t.titulo
        ws["A2"].font = Font(bold=True, size=12)
        ws.append([])
        ws.append(["Horário", *dias])
        for cel in ws[4]:
            cel.font = Font(bold=True)
            cel.fill = PatternFill("solid", fgColor="F1F5F9")
            cel.border = borda
            cel.alignment = Alignment(horizontal="center")
        turno = None
        for l in t.linhas:
            if l.turno != turno:
                turno = l.turno
                ws.append([turno.upper()])
                ws.cell(ws.max_row, 1).font = Font(bold=True, color="64748B")
            ws.append([l.horario, *[c.texto for c in l.celulas]])
            r = ws.max_row
            ws.row_dimensions[r].height = 18 if l.intervalo else 48
            for i, c in enumerate(l.celulas, start=2):
                cel = ws.cell(r, i)
                cel.alignment = Alignment(wrap_text=True, vertical="center", horizontal="center")
                cel.border = borda
                if l.intervalo:
                    cel.fill = PatternFill("solid", fgColor="F8FAFC")
                    cel.font = Font(italic=True, color="94A3B8")
                elif c.cor:
                    cel.fill = PatternFill("solid", fgColor=c.cor[1:].upper())
                    cel.font = Font(color=_texto_sobre(c.cor), size=9)
                else:
                    cel.font = Font(size=9)
            ws.cell(r, 1).border = borda
            ws.cell(r, 1).alignment = Alignment(vertical="center")
        ws.column_dimensions["A"].width = 13
        for col in "BCDEFG"[: len(dias)]:
            ws.column_dimensions[col].width = 22
    if not tabelas:
        wb.create_sheet("Vazio")["A1"] = "Nada para exportar."
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


# ---------- PDF ----------
def _pdf(cabecalho, tabelas, dias, visao):
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4, landscape
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.units import cm
    from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=landscape(A4), leftMargin=1 * cm, rightMargin=1 * cm, topMargin=1 * cm, bottomMargin=1 * cm,
        title=cabecalho,
    )
    titulo = ParagraphStyle("t", fontName="Helvetica-Bold", fontSize=14, leading=18, spaceAfter=2)
    sub = ParagraphStyle("s", fontName="Helvetica", fontSize=10, textColor=colors.HexColor("#64748b"), spaceAfter=8)
    cel = ParagraphStyle("c", fontName="Helvetica", fontSize=7.5, leading=9, alignment=1)
    gerado = timezone.localtime().strftime("%d/%m/%Y %H:%M")
    largura = landscape(A4)[0] - 2 * cm
    col_hora = 2.2 * cm
    col_dia = (largura - col_hora) / len(dias)

    historia = []
    for i, t in enumerate(tabelas):
        if i:
            historia.append(PageBreak())
        historia += [Paragraph(t.titulo, titulo), Paragraph(f"{cabecalho} · gerado em {gerado}", sub)]
        dados = [["Horário", *dias]]
        estilo = [
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#f1f5f9")),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("ALIGN", (0, 0), (-1, 0), "CENTER"),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ]
        turno = None
        for l in t.linhas:
            if l.turno != turno:
                turno = l.turno
                dados.append([turno.upper()] + [""] * len(dias))
                r = len(dados) - 1
                estilo += [
                    ("SPAN", (0, r), (-1, r)),
                    ("BACKGROUND", (0, r), (-1, r), colors.HexColor("#e2e8f0")),
                    ("FONTNAME", (0, r), (-1, r), "Helvetica-Bold"),
                ]
            r = len(dados)
            if l.intervalo:
                dados.append([l.horario, "Intervalo"] + [""] * (len(dias) - 1))
                estilo += [
                    ("SPAN", (1, r), (-1, r)),
                    ("ALIGN", (1, r), (-1, r), "CENTER"),
                    ("TEXTCOLOR", (0, r), (-1, r), colors.HexColor("#94a3b8")),
                    ("BACKGROUND", (1, r), (-1, r), colors.HexColor("#f8fafc")),
                ]
                continue
            linha = [l.horario]
            for j, c in enumerate(l.celulas, start=1):
                cor_texto = "#ffffff"
                if c.cor:
                    estilo.append(("BACKGROUND", (j, r), (j, r), colors.HexColor(c.cor)))
                    cor_texto = "#" + _texto_sobre(c.cor)
                else:
                    cor_texto = "#111827"
                texto = (c.texto or "").replace("&", "&amp;").replace("<", "&lt;").replace("\n", "<br/>")
                linha.append(Paragraph(f'<font color="{cor_texto}">{texto}</font>', cel))
            dados.append(linha)
        tabela = Table(dados, colWidths=[col_hora] + [col_dia] * len(dias), repeatRows=1)
        tabela.setStyle(TableStyle(estilo))
        historia.append(tabela)
    if not tabelas:
        historia.append(Paragraph("Nada para exportar.", titulo))
    historia.append(Spacer(1, 4))
    doc.build(historia)
    return buf.getvalue()
