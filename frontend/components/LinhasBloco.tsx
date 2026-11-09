import { ReactNode } from "react";
import { Aula, DadosGrade, porId } from "@/lib/montagem";

export type Visao = "turma" | "professor" | "local";

export type Catalogo = Pick<DadosGrade, "turmas" | "grupos" | "professores" | "disciplinas" | "locais">;

/** Linhas de texto de um bloco, conforme a visão (por turma mostra professor e local; etc.). */
export function linhasDoBloco(aula: Aula, dados: Catalogo, visao: Visao): ReactNode[] {
  const disc = porId(dados.disciplinas, aula.disciplina);
  const turma = porId(dados.turmas, aula.turma);
  const grupo = porId(dados.grupos, aula.grupo);
  const prof = porId(dados.professores, aula.professor);
  const local = porId(dados.locais, aula.local);
  const nomeTurma = `${turma?.nome ?? "?"}${grupo ? ` · ${grupo.nome}` : ""}`;
  const semLocal = <span className="sem-local">⚠ sem local</span>;
  const nomeProf = prof?.nome ?? <em>sem professor</em>;
  if (visao === "turma")
    return [
      <strong key="d">
        {disc?.nome}
        {grupo ? ` · ${grupo.nome}` : ""}
      </strong>,
      nomeProf,
      local?.nome ?? semLocal,
    ];
  if (visao === "professor") return [<strong key="t">{nomeTurma}</strong>, disc?.nome, local?.nome ?? semLocal];
  return [<strong key="t">{nomeTurma}</strong>, disc?.nome, nomeProf];
}
