"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Crud, Item } from "@/components/Crud";
import { api, textoErro } from "@/lib/api";
import { useGrade } from "@/lib/grade";

type Grupo = { id: number; turma: number; nome: string };

function GruposDaTurma({
  turma,
  grupos,
  editavel,
  recarregar,
}: {
  turma: Item;
  grupos: Grupo[];
  editavel: boolean;
  recarregar: () => Promise<void>;
}) {
  const { base } = useGrade();
  const [erro, setErro] = useState("");
  const meus = grupos.filter((g) => g.turma === turma.id);

  async function rodar(fn: () => Promise<unknown>) {
    setErro("");
    try {
      await fn();
      await recarregar();
    } catch (e) {
      setErro(textoErro(e));
    }
  }

  function adicionar(e: FormEvent) {
    e.preventDefault();
    rodar(() => api(`${base}/grupos`, { method: "POST", body: { turma: turma.id, nome: `Grupo ${meus.length + 1}` } }));
  }

  return (
    <div>
      {meus.length === 0 && <span style={{ color: "var(--muted)" }}>Sem grupos </span>}
      {meus.map((g) => (
        <span className="chip" key={g.id}>
          {g.nome}
          {editavel && (
            <button
              title="Remover grupo"
              onClick={() =>
                confirm(`Remover ${g.nome}? As aulas deste grupo também serão removidas.`) &&
                rodar(() => api(`${base}/grupos/${g.id}`, { method: "DELETE" }))
              }
            >
              ×
            </button>
          )}
        </span>
      ))}
      {editavel && (
        <form style={{ display: "inline" }} onSubmit={adicionar}>
          <button className="btn peq">+ grupo</button>
        </form>
      )}
      {erro && <div className="erro-linha">{erro}</div>}
    </div>
  );
}

export default function Turmas() {
  const { base, grade } = useGrade();
  const [grupos, setGrupos] = useState<Grupo[]>([]);
  const carregarGrupos = useCallback(async () => setGrupos(await api<Grupo[]>(`${base}/grupos`)), [base]);
  useEffect(() => {
    carregarGrupos();
  }, [carregarGrupos]);

  return (
    <>
      <p className="sub">
        Uma turma pode ser dividida em grupos (Grupo 1, Grupo 2…), que podem ter aulas diferentes no mesmo horário.
      </p>
      <Crud
        endpoint={`${base}/turmas`}
        campos={[{ nome: "nome", rotulo: "Turma" }]}
        somenteLeitura={!grade.editavel}
        aoMudar={carregarGrupos}
        vazio="Nenhuma turma cadastrada."
        confirmarExclusao={(t) => `Excluir a turma "${t.nome}", seus grupos, cargas e aulas?`}
        colunaExtra={{
          rotulo: "Grupos",
          render: (t) => (
            <GruposDaTurma turma={t} grupos={grupos} editavel={grade.editavel} recarregar={carregarGrupos} />
          ),
        }}
      />
    </>
  );
}
