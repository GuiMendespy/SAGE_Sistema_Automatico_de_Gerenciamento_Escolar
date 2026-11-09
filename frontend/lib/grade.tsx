"use client";

import { createContext, useContext } from "react";

export type Grade = {
  id: number;
  nome: string;
  estado: "rascunho" | "publicada" | "arquivada";
  editavel: boolean;
  data_publicacao: string | null;
  publicacao_travada_em: string | null;
  publicada_em: string | null;
  versao: number;
  criada_em: string;
};

export const ROTULO_ESTADO: Record<Grade["estado"], string> = {
  rascunho: "Rascunho",
  publicada: "Publicada",
  arquivada: "Arquivada",
};

type ValorGrade = { grade: Grade; recarregarGrade: () => Promise<void>; base: string };

const GradeContexto = createContext<ValorGrade | null>(null);
export const GradeProvider = GradeContexto.Provider;

export function useGrade(): ValorGrade {
  const v = useContext(GradeContexto);
  if (!v) throw new Error("useGrade fora de uma grade");
  return v;
}

const FUSO = "America/Sao_Paulo";

export const formatarDataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: FUSO, dateStyle: "short", timeStyle: "short" });

/** ISO -> valor de <input type="datetime-local"> no fuso da escola. */
export const paraInputLocal = (iso: string) =>
  new Date(iso).toLocaleString("sv-SE", { timeZone: FUSO }).slice(0, 16).replace(" ", "T");
