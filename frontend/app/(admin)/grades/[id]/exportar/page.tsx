"use client";

import { useEffect, useState } from "react";
import { Visao } from "@/components/LinhasBloco";
import { api, textoErro } from "@/lib/api";
import { useGrade } from "@/lib/grade";

type Item = { id: number; nome: string };

const VISOES: { valor: Visao; rotulo: string; plural: string }[] = [
  { valor: "turma", rotulo: "Por turma", plural: "turmas" },
  { valor: "professor", rotulo: "Por professor", plural: "professores" },
  { valor: "local", rotulo: "Por local", plural: "locais" },
];

const FORMATOS = [
  { valor: "pdf", rotulo: "PDF", dica: "uma página por item" },
  { valor: "xlsx", rotulo: "Excel", dica: "uma aba por item" },
  { valor: "csv", rotulo: "CSV", dica: "um arquivo com todos" },
];

export default function Exportar() {
  const { base, grade } = useGrade();
  const [visao, setVisao] = useState<Visao>("turma");
  const [itens, setItens] = useState<Item[]>([]);
  const [marcados, setMarcados] = useState<Set<number>>(new Set());
  const [formato, setFormato] = useState("pdf");
  const [erro, setErro] = useState("");

  useEffect(() => {
    const url = visao === "turma" ? `${base}/turmas` : visao === "professor" ? `${base}/professores` : "/locais";
    api<Item[]>(url)
      .then((l) => {
        setItens(l);
        setMarcados(new Set(l.map((i) => i.id)));
      })
      .catch((e) => setErro(textoErro(e)));
  }, [base, visao]);

  const todos = itens.length > 0 && marcados.size === itens.length;
  const alternar = (id: number) =>
    setMarcados((m) => {
      const n = new Set(m);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const ids = todos ? "todos" : [...marcados].join(",");
  const href = `/api${base}/exportar?visao=${visao}&formato=${formato}&ids=${ids}`;
  const plural = VISOES.find((v) => v.valor === visao)!.plural;

  return (
    <>
      <p className="sub">
        Exportação em lote da grade {grade.nome}: escolha a visão e selecione todos ou itens específicos.
      </p>
      {erro && <p className="erro-linha">{erro}</p>}
      <div className="painel-bloco">
        <div className="montagem-topo">
          <div className="seg">
            {VISOES.map((v) => (
              <button key={v.valor} className={visao === v.valor ? "ativo" : ""} onClick={() => setVisao(v.valor)}>
                {v.rotulo}
              </button>
            ))}
          </div>
        </div>

        <label className="linha-check">
          <input
            type="checkbox"
            checked={todos}
            onChange={() => setMarcados(todos ? new Set() : new Set(itens.map((i) => i.id)))}
          />
          <strong>Todos os {plural}</strong>
        </label>
        <div className="lista-checks">
          {itens.map((i) => (
            <label key={i.id} className="linha-check">
              <input type="checkbox" checked={marcados.has(i.id)} onChange={() => alternar(i.id)} />
              {i.nome}
            </label>
          ))}
          {itens.length === 0 && <p className="vazio">Nada cadastrado.</p>}
        </div>

        <div className="montagem-topo" style={{ marginTop: 16 }}>
          {FORMATOS.map((f) => (
            <label key={f.valor} className="linha-check">
              <input type="radio" name="formato" checked={formato === f.valor} onChange={() => setFormato(f.valor)} />
              {f.rotulo} <small className="sub">({f.dica})</small>
            </label>
          ))}
        </div>

        {marcados.size ? (
          <a className="btn prim" href={href} download>
            Baixar {marcados.size} {marcados.size === 1 ? "item" : "itens"}
          </a>
        ) : (
          <button className="btn prim" disabled>
            Selecione ao menos um item
          </button>
        )}
      </div>
    </>
  );
}
