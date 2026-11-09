"use client";

import { DndContext } from "@dnd-kit/core";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { GradeSemanal } from "@/components/GradeSemanal";
import { Catalogo, linhasDoBloco, Visao } from "@/components/LinhasBloco";
import { api, ApiError } from "@/lib/api";
import { formatarDataHora } from "@/lib/grade";
import { Aula, corTexto, porId } from "@/lib/montagem";
import { DIAS, Horario, rotuloTurno } from "@/lib/tempo";

type Publico = {
  escola: { nome: string; slug: string };
  grade: { nome: string; publicada_em: string } | null;
} & Partial<Catalogo & { horarios: Horario[]; aulas: Aula[] }>;

const VISOES: { valor: Visao; rotulo: string }[] = [
  { valor: "turma", rotulo: "Turma" },
  { valor: "professor", rotulo: "Professor" },
  { valor: "local", rotulo: "Local" },
];

const FORMATOS = [
  { valor: "pdf", rotulo: "PDF" },
  { valor: "xlsx", rotulo: "Excel" },
  { valor: "csv", rotulo: "CSV" },
];

function Blocos({ aulas, dados, visao }: { aulas: Aula[]; dados: Catalogo; visao: Visao }) {
  return (
    <>
      {aulas.map((a) => {
        const cor = porId(dados.disciplinas, a.disciplina)?.cor ?? "#94a3b8";
        return (
          <div key={a.id} className="bloco" style={{ background: cor, color: corTexto(cor) }}>
            {linhasDoBloco(a, dados, visao).map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
        );
      })}
    </>
  );
}

function Consulta() {
  const { slug } = useParams<{ slug: string }>();
  const busca = useSearchParams();
  const router = useRouter();
  const [dados, setDados] = useState<Publico | null>(null);
  const [erro, setErro] = useState("");
  // Celular: um dia por vez, começando por hoje (domingo → segunda).
  const [dia, setDia] = useState(() => Math.min(Math.max(new Date().getDay() - 1, 0), 5));

  useEffect(() => {
    api<Publico>(`/publico/${slug}`)
      .then(setDados)
      .catch((e) => setErro(e instanceof ApiError && e.status === 404 ? "Escola não encontrada." : "Não foi possível carregar a grade."));
  }, [slug]);

  if (erro) return <main className="centro">{erro}</main>;
  if (!dados) return <main className="centro">Carregando…</main>;

  const { escola, grade } = dados;
  if (!grade || !dados.aulas)
    return (
      <main className="centro">
        <div className="cartao">
          <h1>{escola.nome}</h1>
          <p className="sub">Esta escola ainda não publicou a grade de aulas.</p>
        </div>
      </main>
    );

  const cat = dados as Catalogo & { horarios: Horario[]; aulas: Aula[] };
  const visao = (VISOES.some((v) => v.valor === busca.get("visao")) ? busca.get("visao") : "turma") as Visao;
  const lista = visao === "turma" ? cat.turmas : visao === "professor" ? cat.professores : cat.locais;
  const idBusca = Number(busca.get("id"));
  const id = lista.some((x) => x.id === idBusca) ? idBusca : lista[0]?.id;
  const filtrar = (v: Visao, novoId?: number) =>
    router.replace(`?visao=${v}${novoId ? `&id=${novoId}` : ""}`, { scroll: false });

  const campo = visao === "turma" ? "turma" : visao === "professor" ? "professor" : "local";
  const aulas = cat.aulas.filter((a) => a[campo] === id);
  const numDias = cat.aulas.some((a) => a.dia === 5) ? 6 : 5;
  const turnos = new Set(aulas.map((a) => porId(cat.horarios, a.horario)?.turno));
  const horarios = turnos.size ? cat.horarios.filter((h) => turnos.has(h.turno)) : cat.horarios;
  const doSlot = (d: number, h: number) => aulas.filter((a) => a.dia === d && a.horario === h);
  const exportar = (formato: string) => `/api/publico/${slug}/exportar?visao=${visao}&ids=${id}&formato=${formato}`;

  return (
    <div className="publico">
      <header className="publico-topo">
        <div>
          <h1>{escola.nome}</h1>
          <p className="sub">
            Grade {grade.nome} · atualizada em {formatarDataHora(grade.publicada_em)}
          </p>
        </div>
      </header>

      <div className="publico-filtros">
        <div className="seg">
          {VISOES.map((v) => (
            <button key={v.valor} className={visao === v.valor ? "ativo" : ""} onClick={() => filtrar(v.valor)}>
              {v.rotulo}
            </button>
          ))}
        </div>
        <select value={id ?? ""} onChange={(e) => filtrar(visao, Number(e.target.value))} aria-label="Selecionar">
          {lista.map((x) => (
            <option key={x.id} value={x.id}>
              {x.nome}
            </option>
          ))}
        </select>
        <div className="exportar">
          Baixar:
          {FORMATOS.map((f) => (
            <a key={f.valor} className="btn peq" href={exportar(f.valor)} download>
              {f.rotulo}
            </a>
          ))}
        </div>
      </div>

      {/* Computador: tabela da semana */}
      <div className="so-desktop">
        <DndContext>
          <GradeSemanal
            horarios={horarios}
            numDias={numDias}
            conteudo={({ dia: d, horario: h }) => <Blocos aulas={doSlot(d, h)} dados={cat} visao={visao} />}
          />
        </DndContext>
      </div>

      {/* Celular: um dia por vez */}
      <div className="so-celular">
        <div className="dias-celular">
          {DIAS.slice(0, numDias).map((nome, i) => (
            <button key={nome} className={dia === i ? "ativo" : ""} onClick={() => setDia(i)}>
              {nome.slice(0, 3)}
            </button>
          ))}
        </div>
        {horarios.map((h, i) => {
          const novoTurno = i === 0 || horarios[i - 1].turno !== h.turno;
          const doHorario = h.intervalo ? [] : doSlot(dia, h.id);
          return (
            <div key={h.id}>
              {novoTurno && <h3 className="turno-celular">{rotuloTurno(h.turno)}</h3>}
              <div className={`horario-celular${h.intervalo ? " intervalo" : ""}`}>
                <div className="hora">
                  {h.inicio}
                  <br />
                  <small>{h.fim}</small>
                </div>
                <div className="celula-blocos">
                  {h.intervalo ? (
                    <span>Intervalo</span>
                  ) : doHorario.length ? (
                    <Blocos aulas={doHorario} dados={cat} visao={visao} />
                  ) : (
                    <span className="livre">—</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function PaginaPublica() {
  return (
    <Suspense fallback={<main className="centro">Carregando…</main>}>
      <Consulta />
    </Suspense>
  );
}
