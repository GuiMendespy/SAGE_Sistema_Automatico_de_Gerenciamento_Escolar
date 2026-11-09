"use client";

import { Crud } from "@/components/Crud";
import { useGrade } from "@/lib/grade";

export default function Professores() {
  const { base, grade } = useGrade();
  return (
    <Crud
      endpoint={`${base}/professores`}
      campos={[{ nome: "nome", rotulo: "Professor" }]}
      somenteLeitura={!grade.editavel}
      vazio="Nenhum professor cadastrado."
      confirmarExclusao={(p) => `Excluir "${p.nome}"? As aulas dele ficarão sem professor.`}
    />
  );
}
