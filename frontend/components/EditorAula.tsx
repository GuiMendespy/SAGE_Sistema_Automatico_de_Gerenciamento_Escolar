"use client";

import { FormEvent, useState } from "react";
import { Aula, DadosGrade } from "@/lib/montagem";
import { DIAS, rotuloTurno } from "@/lib/tempo";

export type RascunhoAula = Partial<Omit<Aula, "id">> & { id?: number };

type Props = {
  dados: DadosGrade;
  inicial: RascunhoAula;
  somenteLeitura?: boolean;
  aoSalvar: (aula: RascunhoAula) => Promise<string | null>;
  aoRemover?: () => Promise<string | null>;
  aoFechar: () => void;
};

const num = (v: string) => (v === "" ? null : Number(v));

/** Janela de edição de um bloco: turma/grupo, disciplina, professor, local, dia e horário. */
export function EditorAula({ dados, inicial, somenteLeitura, aoSalvar, aoRemover, aoFechar }: Props) {
  const [aula, setAula] = useState<RascunhoAula>({ grupo: null, professor: null, local: null, ...inicial });
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const grupos = dados.grupos.filter((g) => g.turma === aula.turma);
  const mudar = (campo: keyof RascunhoAula, valor: number | null) =>
    setAula((a) => ({ ...a, [campo]: valor, ...(campo === "turma" ? { grupo: null } : {}) }));

  async function rodar(fn: () => Promise<string | null>) {
    setSalvando(true);
    const msg = await fn();
    setSalvando(false);
    if (msg) setErro(msg);
  }

  function salvar(e: FormEvent) {
    e.preventDefault();
    rodar(() => aoSalvar(aula));
  }

  return (
    <div className="modal-fundo" onClick={aoFechar}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={salvar}>
        <h3>{aula.id ? "Editar aula" : "Nova aula"}</h3>
        <fieldset disabled={somenteLeitura} style={{ border: 0, padding: 0, margin: 0 }}>
          <div className="modal-campos">
            <label>
              Turma
              <select value={aula.turma ?? ""} onChange={(e) => mudar("turma", num(e.target.value))} required>
                <option value="" disabled>
                  —
                </option>
                {dados.turmas.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nome}
                  </option>
                ))}
              </select>
            </label>
            {grupos.length > 0 && (
              <label>
                Grupo
                <select value={aula.grupo ?? ""} onChange={(e) => mudar("grupo", num(e.target.value))}>
                  <option value="">Turma inteira</option>
                  {grupos.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nome}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Disciplina
              <select value={aula.disciplina ?? ""} onChange={(e) => mudar("disciplina", num(e.target.value))} required>
                <option value="" disabled>
                  —
                </option>
                {dados.disciplinas.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nome}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Professor
              <select value={aula.professor ?? ""} onChange={(e) => mudar("professor", num(e.target.value))}>
                <option value="">— sem professor —</option>
                {dados.professores.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Local
              <select value={aula.local ?? ""} onChange={(e) => mudar("local", num(e.target.value))}>
                <option value="">— sem local —</option>
                {dados.locais.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nome}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Dia
              <select value={aula.dia ?? ""} onChange={(e) => mudar("dia", num(e.target.value))} required>
                <option value="" disabled>
                  —
                </option>
                {DIAS.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Horário
              <select value={aula.horario ?? ""} onChange={(e) => mudar("horario", num(e.target.value))} required>
                <option value="" disabled>
                  —
                </option>
                {dados.horarios
                  .filter((h) => !h.intervalo)
                  .map((h) => (
                    <option key={h.id} value={h.id}>
                      {rotuloTurno(h.turno)} {h.inicio}–{h.fim}
                    </option>
                  ))}
              </select>
            </label>
          </div>
        </fieldset>
        {erro && <p className="erro-linha">{erro}</p>}
        <div className="modal-acoes">
          {aula.id && aoRemover && !somenteLeitura && (
            <button type="button" className="btn perigo" disabled={salvando} onClick={() => rodar(aoRemover)}>
              Remover da grade
            </button>
          )}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn" onClick={aoFechar}>
            {somenteLeitura ? "Fechar" : "Cancelar"}
          </button>
          {!somenteLeitura && (
            <button className="btn prim" disabled={salvando}>
              Salvar
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
