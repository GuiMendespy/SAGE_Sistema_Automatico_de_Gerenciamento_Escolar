"use client";

import { Crud } from "@/components/Crud";

export default function Locais() {
  return (
    <>
      <h1>Locais</h1>
      <p className="sub">
        Salas, laboratórios, auditório… Valem para todas as grades da escola: renomear um local altera o nome em todas
        elas.
      </p>
      <Crud
        endpoint="/locais"
        campos={[{ nome: "nome", rotulo: "Nome" }]}
        vazio="Nenhum local cadastrado."
        confirmarExclusao={(l) =>
          `Excluir "${l.nome}"? Aulas de rascunhos e grades arquivadas que usam este local ficarão "sem local".`
        }
      />
    </>
  );
}
