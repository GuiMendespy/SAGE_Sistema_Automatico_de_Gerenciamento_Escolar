"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { api, textoErro } from "@/lib/api";
import { Grade, ROTULO_ESTADO } from "@/lib/grade";

export default function Grades() {
  const [grades, setGrades] = useState<Grade[] | null>(null);
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => setGrades(await api<Grade[]>("/grades")), []);
  useEffect(() => {
    carregar().catch((e) => setErro(textoErro(e)));
  }, [carregar]);

  async function acao(fn: () => Promise<unknown>) {
    setErro("");
    try {
      await fn();
      await carregar();
    } catch (e) {
      setErro(textoErro(e));
    }
  }

  function criar(e: FormEvent) {
    e.preventDefault();
    acao(async () => {
      await api("/grades", { method: "POST", body: { nome } });
      setNome("");
    });
  }

  return (
    <>
      <h1>Grades</h1>
      <p className="sub">Cada grade é uma semana padrão que se repete durante todo o período (ex.: 2027.1).</p>

      <form className="linha-form" onSubmit={criar}>
        <label>
          Nova grade
          <input type="text" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="2027.1" required />
        </label>
        <button className="btn prim">Criar do zero</button>
      </form>
      {erro && <p className="erro-linha">{erro}</p>}

      <table className="tabela">
        <thead>
          <tr>
            <th>Nome</th>
            <th>Estado</th>
            <th>Criada em</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {grades?.length === 0 && (
            <tr>
              <td colSpan={9} className="vazio">
                Nenhuma grade ainda.
              </td>
            </tr>
          )}
          {grades?.map((g) => (
            <tr key={g.id}>
              <td>
                <Link href={`/grades/${g.id}`}>{g.nome}</Link>
              </td>
              <td>
                <span className={`selo ${g.estado}`}>{ROTULO_ESTADO[g.estado]}</span>
              </td>
              <td>{new Date(g.criada_em).toLocaleDateString("pt-BR")}</td>
              <td className="acoes">
                <Link className="btn peq" href={`/grades/${g.id}`}>
                  Abrir
                </Link>
                {g.estado !== "publicada" && (
                  <button
                    className="btn perigo peq"
                    onClick={() =>
                      confirm(`Excluir a grade "${g.nome}" e tudo que há nela?`) &&
                      acao(() => api(`/grades/${g.id}`, { method: "DELETE" }))
                    }
                  >
                    Excluir
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
