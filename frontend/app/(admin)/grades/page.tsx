"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { AcoesGrade, SituacaoPublicacao } from "@/components/AcoesGrade";
import { api, textoErro } from "@/lib/api";
import { Grade, ROTULO_ESTADO } from "@/lib/grade";

const ORDEM: Grade["estado"][] = ["publicada", "rascunho", "arquivada"];
const TITULOS = { publicada: "Publicada", rascunho: "Rascunhos / preparadas", arquivada: "Arquivadas" };

export default function Grades() {
  const router = useRouter();
  const [grades, setGrades] = useState<Grade[] | null>(null);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => setGrades(await api<Grade[]>("/grades")), []);
  useEffect(() => {
    carregar().catch((e) => setErro(textoErro(e)));
  }, [carregar]);

  const publicada = grades?.find((g) => g.estado === "publicada");

  async function criar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const nome = form.get("nome") as string;
    const base = form.get("base") as string;
    setErro("");
    try {
      const nova = base
        ? await api<Grade>(`/grades/${base}/copiar`, { method: "POST", body: { nome } })
        : await api<Grade>("/grades", { method: "POST", body: { nome } });
      router.push(`/grades/${nova.id}`);
    } catch (err) {
      setErro(textoErro(err));
    }
  }

  async function excluir(g: Grade) {
    if (!confirm(`Excluir a grade "${g.nome}" e tudo que há nela?`)) return;
    try {
      await api(`/grades/${g.id}`, { method: "DELETE" });
      await carregar();
    } catch (err) {
      setErro(textoErro(err));
    }
  }

  return (
    <>
      <h1>Grades</h1>
      <p className="sub">
        Cada grade é uma semana padrão que se repete durante todo o período. Só uma fica publicada; ao publicar outra, a
        anterior vai para Arquivadas.
      </p>

      <form className="linha-form painel-bloco" onSubmit={criar}>
        <label>
          Nova grade
          <input type="text" name="nome" placeholder="2027.1" required />
        </label>
        <label>
          A partir de
          <select name="base" defaultValue="">
            <option value="">Do zero</option>
            {grades?.map((g) => (
              <option key={g.id} value={g.id}>
                Cópia de {g.nome} ({ROTULO_ESTADO[g.estado].toLowerCase()})
              </option>
            ))}
          </select>
        </label>
        <button className="btn prim">Criar</button>
      </form>
      {erro && <p className="erro-linha">{erro}</p>}
      {grades?.length === 0 && <p className="vazio">Nenhuma grade ainda.</p>}

      {ORDEM.map((estado) => {
        const lista = grades?.filter((g) => g.estado === estado) ?? [];
        if (!lista.length) return null;
        return (
          <section key={estado} style={{ marginBottom: 24 }}>
            <h3>{TITULOS[estado]}</h3>
            <table className="tabela">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Publicação</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {lista.map((g) => (
                  <tr key={g.id}>
                    <td>
                      <Link href={`/grades/${g.id}`}>
                        <strong>{g.nome}</strong>
                      </Link>{" "}
                      <span className={`selo ${g.estado}`}>{ROTULO_ESTADO[g.estado]}</span>
                    </td>
                    <td>
                      <SituacaoPublicacao grade={g} />
                    </td>
                    <td className="acoes">
                      <Link className="btn peq" href={`/grades/${g.id}`}>
                        {g.editavel ? "Editar" : "Consultar"}
                      </Link>
                      <AcoesGrade grade={g} publicada={publicada} aoMudar={carregar} compacto />
                      {g.estado !== "publicada" && (
                        <button className="btn perigo peq" onClick={() => excluir(g)}>
                          Excluir
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        );
      })}
    </>
  );
}
