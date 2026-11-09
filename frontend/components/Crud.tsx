"use client";

import { FormEvent, ReactNode, useCallback, useEffect, useState } from "react";
import { api, textoErro } from "@/lib/api";

export type Valor = string | number | boolean | null;
export type Item = { id: number } & Record<string, unknown>;

export type Campo = {
  nome: string;
  rotulo: string;
  tipo?: "text" | "color" | "time" | "number" | "select" | "checkbox";
  opcoes?: { valor: string; rotulo: string }[];
  padrao?: Valor;
  /** Coluna só para exibição (calculada pelo servidor). */
  somenteExibir?: boolean;
  formatar?: (item: Item) => ReactNode;
};

type Props = {
  endpoint: string;
  campos: Campo[];
  somenteLeitura?: boolean;
  colunaExtra?: { rotulo: string; render: (item: Item) => ReactNode };
  aoMudar?: () => void;
  confirmarExclusao?: (item: Item) => string;
  vazio?: string;
};

function valoresPadrao(campos: Campo[]) {
  const v: Record<string, Valor> = {};
  for (const c of campos) {
    if (c.somenteExibir) continue;
    v[c.nome] = c.padrao ?? (c.tipo === "checkbox" ? false : c.tipo === "color" ? "#6366f1" : "");
  }
  return v;
}

export function Entrada({
  campo,
  valor,
  aoMudar,
  disabled,
}: {
  campo: Campo;
  valor: Valor | undefined;
  aoMudar: (v: Valor) => void;
  disabled?: boolean;
}) {
  const tipo = campo.tipo ?? "text";
  if (tipo === "select")
    return (
      <select value={String(valor ?? "")} onChange={(e) => aoMudar(e.target.value)} disabled={disabled} required>
        <option value="" disabled>
          —
        </option>
        {campo.opcoes?.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.rotulo}
          </option>
        ))}
      </select>
    );
  if (tipo === "checkbox")
    return <input type="checkbox" checked={Boolean(valor)} onChange={(e) => aoMudar(e.target.checked)} disabled={disabled} />;
  return (
    <input
      type={tipo}
      value={valor === null || valor === undefined ? "" : String(valor)}
      onChange={(e) => aoMudar(tipo === "number" ? (e.target.value === "" ? "" : Number(e.target.value)) : e.target.value)}
      disabled={disabled}
      required={tipo !== "color"}
      min={tipo === "number" ? 0 : undefined}
    />
  );
}

/** Tabela com criação, edição em linha e exclusão para um endpoint REST simples. */
export function Crud({ endpoint, campos, somenteLeitura, colunaExtra, aoMudar, confirmarExclusao, vazio }: Props) {
  const [itens, setItens] = useState<Item[] | null>(null);
  const [novo, setNovo] = useState(() => valoresPadrao(campos));
  const [edicoes, setEdicoes] = useState<Record<number, Record<string, Valor>>>({});
  const [erros, setErros] = useState<Record<string, string>>({});
  const editaveis = campos.filter((c) => !c.somenteExibir);

  const carregar = useCallback(async () => {
    try {
      setItens(await api<Item[]>(endpoint));
    } catch (err) {
      setErros({ geral: textoErro(err) });
    }
  }, [endpoint]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const erro = (chave: string, msg?: string) =>
    setErros((e) => {
      const n = { ...e };
      if (msg) n[chave] = msg;
      else delete n[chave];
      return n;
    });

  async function depois() {
    await carregar();
    aoMudar?.();
  }

  async function criar(e: FormEvent) {
    e.preventDefault();
    try {
      await api(endpoint, { method: "POST", body: novo });
      setNovo(valoresPadrao(campos));
      erro("novo");
      await depois();
    } catch (err) {
      erro("novo", textoErro(err));
    }
  }

  async function salvar(item: Item) {
    try {
      await api(`${endpoint}/${item.id}`, { method: "PATCH", body: edicoes[item.id] });
      setEdicoes(({ [item.id]: _, ...resto }) => resto);
      erro(String(item.id));
      await depois();
    } catch (err) {
      erro(String(item.id), textoErro(err));
    }
  }

  async function excluir(item: Item) {
    const msg = confirmarExclusao?.(item) ?? "Excluir este item?";
    if (!confirm(msg)) return;
    try {
      await api(`${endpoint}/${item.id}`, { method: "DELETE" });
      erro(String(item.id));
      await depois();
    } catch (err) {
      erro(String(item.id), textoErro(err));
    }
  }

  return (
    <>
      {!somenteLeitura && (
        <form className="linha-form" onSubmit={criar}>
          {editaveis.map((c) => (
            <label key={c.nome} className={c.tipo === "checkbox" ? "inline" : ""}>
              {c.rotulo}
              <Entrada campo={c} valor={novo[c.nome]} aoMudar={(v) => setNovo((n) => ({ ...n, [c.nome]: v }))} />
            </label>
          ))}
          <button className="btn prim" type="submit">
            Adicionar
          </button>
          {erros.novo && <span className="erro-linha">{erros.novo}</span>}
        </form>
      )}
      {erros.geral && <p className="erro-linha">{erros.geral}</p>}

      <table className="tabela">
        <thead>
          <tr>
            {campos.map((c) => (
              <th key={c.nome}>{c.rotulo}</th>
            ))}
            {colunaExtra && <th>{colunaExtra.rotulo}</th>}
            {!somenteLeitura && <th />}
          </tr>
        </thead>
        <tbody>
          {itens === null && (
            <tr>
              <td colSpan={99} className="vazio">
                Carregando…
              </td>
            </tr>
          )}
          {itens?.length === 0 && (
            <tr>
              <td colSpan={99} className="vazio">
                {vazio ?? "Nenhum item cadastrado."}
              </td>
            </tr>
          )}
          {itens?.map((item) => {
            const edicao = edicoes[item.id];
            const atual = { ...item, ...edicao };
            return (
              <tr key={item.id}>
                {campos.map((c) => (
                  <td key={c.nome}>
                    {c.formatar ? (
                      c.formatar(item)
                    ) : c.somenteExibir || somenteLeitura ? (
                      String(item[c.nome] ?? "")
                    ) : (
                      <Entrada
                        campo={c}
                        valor={atual[c.nome] as Valor}
                        aoMudar={(v) => setEdicoes((e) => ({ ...e, [item.id]: { ...e[item.id], [c.nome]: v } }))}
                      />
                    )}
                  </td>
                ))}
                {colunaExtra && <td>{colunaExtra.render(item)}</td>}
                {!somenteLeitura && (
                  <td className="acoes">
                    {erros[item.id] && <span className="erro-linha">{erros[item.id]} </span>}
                    {edicao && (
                      <>
                        <button className="btn prim peq" onClick={() => salvar(item)}>
                          Salvar
                        </button>
                        <button className="btn peq" onClick={() => setEdicoes(({ [item.id]: _, ...r }) => r)}>
                          Cancelar
                        </button>
                      </>
                    )}
                    <button className="btn perigo peq" onClick={() => excluir(item)}>
                      Excluir
                    </button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}
