"use client";

import { createContext, useContext } from "react";
import type { Sessao } from "./api";

export type Escola = Sessao["escolas"][number];

type ValorSessao = { sessao: Sessao; escola: Escola; recarregar: () => Promise<void> };

const SessaoContexto = createContext<ValorSessao | null>(null);

export const SessaoProvider = SessaoContexto.Provider;

export function useSessao(): ValorSessao {
  const v = useContext(SessaoContexto);
  if (!v) throw new Error("useSessao fora da área administrativa");
  return v;
}
