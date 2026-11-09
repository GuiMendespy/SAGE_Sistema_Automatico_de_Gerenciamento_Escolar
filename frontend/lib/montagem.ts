"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import type { Grade } from "./grade";
import type { Horario } from "./tempo";

export type Turma = { id: number; nome: string };
export type Grupo = { id: number; turma: number; nome: string };
export type Professor = { id: number; nome: string };
export type Disciplina = { id: number; nome: string; cor: string };
export type Local = { id: number; nome: string };
export type Carga = { id: number; turma: number; disciplina: number; aulas_semana: number };
export type Aula = {
  id: number;
  turma: number;
  grupo: number | null;
  disciplina: number;
  professor: number | null;
  local: number | null;
  dia: number;
  horario: number;
};

export type Conflito = { tipo: string; mensagem: string; aulas: number[] };

export type DadosGrade = {
  grade: Grade;
  horarios: Horario[];
  locais: Local[];
  turmas: Turma[];
  grupos: Grupo[];
  professores: Professor[];
  disciplinas: Disciplina[];
  cargas: Carga[];
  aulas: Aula[];
  conflitos: Conflito[];
};

/** Carrega tudo que a tela de montagem precisa. A grade vem primeiro: a versão nunca é mais nova que os dados. */
export function useDadosGrade(gradeId: number) {
  const [dados, setDados] = useState<DadosGrade | null>(null);

  const recarregar = useCallback(async () => {
    const base = `/grades/${gradeId}`;
    const grade = await api<Grade>(base);
    const [horarios, locais, turmas, grupos, professores, disciplinas, cargas, aulas, conflitos] = await Promise.all([
      api<Horario[]>("/horarios"),
      api<Local[]>("/locais"),
      api<Turma[]>(`${base}/turmas`),
      api<Grupo[]>(`${base}/grupos`),
      api<Professor[]>(`${base}/professores`),
      api<Disciplina[]>(`${base}/disciplinas`),
      api<Carga[]>(`${base}/cargas`),
      api<Aula[]>(`${base}/aulas`),
      api<Conflito[]>(`${base}/conflitos`),
    ]);
    const d = { grade, horarios, locais, turmas, grupos, professores, disciplinas, cargas, aulas, conflitos };
    setDados(d);
    return d;
  }, [gradeId]);

  useEffect(() => {
    recarregar();
  }, [recarregar]);

  return { dados, recarregar };
}

export const porId = <T extends { id: number }>(lista: T[], id: number | null | undefined) =>
  id == null ? undefined : lista.find((x) => x.id === id);

/** Cor de texto legível (preto/branco) sobre a cor da disciplina. */
export function corTexto(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#111827" : "#ffffff";
}

/** Quantos horários distintos da turma já têm aula da disciplina (grupos no mesmo horário contam uma vez). */
export function aulasColocadas(aulas: Aula[], turma: number, disciplina: number) {
  const slots = new Set(
    aulas.filter((a) => a.turma === turma && a.disciplina === disciplina).map((a) => `${a.dia}-${a.horario}`),
  );
  return slots.size;
}

/**
 * Sugere professor e local: os usados por último nesta turma + disciplina; se não houver,
 * o professor que mais dá esta disciplina nas outras turmas da grade.
 */
export function sugestao(aulas: Aula[], turma: number, disciplina: number) {
  const anteriores = aulas.filter((a) => a.turma === turma && a.disciplina === disciplina);
  const ultima = anteriores[anteriores.length - 1];
  if (ultima) return { professor: ultima.professor, local: ultima.local };
  const contagem = new Map<number, number>();
  for (const a of aulas)
    if (a.disciplina === disciplina && a.professor != null) contagem.set(a.professor, (contagem.get(a.professor) ?? 0) + 1);
  const professor = [...contagem.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
  return { professor, local: null };
}
