"use client";

import { useDraggable, useDroppable } from "@dnd-kit/core";
import { Fragment, ReactNode } from "react";
import { DIAS, Horario, rotuloTurno, TURNOS } from "@/lib/tempo";

export type DadosSlot = { dia: number; horario: number };

function Celula({ dia, horario, soltavel, children }: DadosSlot & { soltavel: boolean; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: `slot-${dia}-${horario}`, data: { dia, horario }, disabled: !soltavel });
  return (
    <td ref={setNodeRef} className={`celula${isOver ? " sobre" : ""}`}>
      <div className="celula-blocos">{children}</div>
    </td>
  );
}

/** Tabela dias × horários. `conteudo` devolve os blocos de cada célula. */
export function GradeSemanal({
  horarios,
  conteudo,
  soltavel = false,
  numDias = DIAS.length,
}: {
  horarios: Horario[];
  conteudo: (slot: DadosSlot) => ReactNode;
  soltavel?: boolean;
  /** 5 = segunda a sexta; 6 = inclui sábado. */
  numDias?: number;
}) {
  const dias = DIAS.slice(0, numDias);
  const turnos = TURNOS.filter((t) => horarios.some((h) => h.turno === t.valor));
  if (!turnos.length) return <p className="vazio">Cadastre os horários da escola (menu Horários) para montar a grade.</p>;

  return (
    <table className="grade-semanal">
      <thead>
        <tr>
          <th className="hora">Horário</th>
          {dias.map((d) => (
            <th key={d}>{d}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {turnos.map((t) => (
          <Fragment key={t.valor}>
            <tr className="linha-turno">
              <td colSpan={dias.length + 1}>{rotuloTurno(t.valor)}</td>
            </tr>
            {horarios
              .filter((h) => h.turno === t.valor)
              .map((h) =>
                h.intervalo ? (
                  <tr key={h.id} className="linha-intervalo">
                    <td className="hora">
                      {h.inicio}–{h.fim}
                    </td>
                    <td colSpan={dias.length}>Intervalo</td>
                  </tr>
                ) : (
                  <tr key={h.id}>
                    <td className="hora">
                      {h.inicio}
                      <br />
                      <small>{h.fim}</small>
                    </td>
                    {dias.map((_, dia) => (
                      <Celula key={dia} dia={dia} horario={h.id} soltavel={soltavel}>
                        {conteudo({ dia, horario: h.id })}
                      </Celula>
                    ))}
                  </tr>
                ),
              )}
          </Fragment>
        ))}
      </tbody>
    </table>
  );
}

/** Bloco colorido; arrastável quando `arrastavel` (dados vão em `data`). */
export function Bloco({
  id,
  data,
  arrastavel,
  cor,
  corDoTexto,
  destaque,
  onClick,
  children,
}: {
  id: string;
  data?: Record<string, unknown>;
  arrastavel?: boolean;
  cor: string;
  corDoTexto: string;
  destaque?: "aviso" | "conflito";
  onClick?: () => void;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id, data, disabled: !arrastavel });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className={`bloco${destaque ? ` ${destaque}` : ""}${isDragging ? " arrastando" : ""}`}
      style={{
        background: cor,
        color: corDoTexto,
        transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
        cursor: arrastavel ? "grab" : "pointer",
      }}
    >
      {children}
    </div>
  );
}
