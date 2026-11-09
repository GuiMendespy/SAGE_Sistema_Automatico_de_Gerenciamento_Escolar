"use client";

import { Crud } from "@/components/Crud";
import { TURNOS } from "@/lib/tempo";

export default function Horarios() {
  return (
    <>
      <h1>Horários</h1>
      <p className="sub">
        Horários de aula e intervalos (recreio) de cada turno. Valem para todas as grades da escola, de segunda a
        sábado.
      </p>
      <Crud
        endpoint="/horarios"
        campos={[
          { nome: "turno", rotulo: "Turno", tipo: "select", opcoes: TURNOS, padrao: "manha" },
          { nome: "inicio", rotulo: "Início", tipo: "time" },
          { nome: "duracao_minutos", rotulo: "Duração (min)", tipo: "number", padrao: 50 },
          { nome: "fim", rotulo: "Fim", somenteExibir: true },
          { nome: "intervalo", rotulo: "Intervalo?", tipo: "checkbox" },
        ]}
        vazio="Nenhum horário cadastrado."
      />
    </>
  );
}
