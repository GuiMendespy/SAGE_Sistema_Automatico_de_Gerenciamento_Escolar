"use client";

import { Crud } from "@/components/Crud";
import { useGrade } from "@/lib/grade";

export default function Disciplinas() {
  const { base, grade } = useGrade();
  return (
    <Crud
      endpoint={`${base}/disciplinas`}
      campos={[
        { nome: "cor", rotulo: "Cor", tipo: "color" },
        { nome: "nome", rotulo: "Disciplina" },
      ]}
      somenteLeitura={!grade.editavel}
      vazio="Nenhuma disciplina cadastrada."
      confirmarExclusao={(d) => `Excluir "${d.nome}"? As cargas e aulas desta disciplina também serão removidas.`}
    />
  );
}
