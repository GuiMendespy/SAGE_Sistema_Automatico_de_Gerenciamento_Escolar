"use client";

import { DndContext, DragEndEvent, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { ReactNode, useEffect, useRef, useState } from "react";
import { EditorAula, RascunhoAula } from "@/components/EditorAula";
import { Bloco, DadosSlot, GradeSemanal } from "@/components/GradeSemanal";
import { api, ApiError, textoErro } from "@/lib/api";
import { useGrade } from "@/lib/grade";
import { Aula, aulasColocadas, corTexto, DadosGrade, porId, sugestao, useDadosGrade } from "@/lib/montagem";

type Visao = "turma" | "professor" | "local";
const VISOES: { valor: Visao; rotulo: string }[] = [
  { valor: "turma", rotulo: "Por turma" },
  { valor: "professor", rotulo: "Por professor" },
  { valor: "local", rotulo: "Por local" },
];

class Cancelado extends Error {}

function linhasDoBloco(aula: Aula, dados: DadosGrade, visao: Visao): ReactNode[] {
  const disc = porId(dados.disciplinas, aula.disciplina);
  const turma = porId(dados.turmas, aula.turma);
  const grupo = porId(dados.grupos, aula.grupo);
  const prof = porId(dados.professores, aula.professor);
  const local = porId(dados.locais, aula.local);
  const nomeTurma = `${turma?.nome ?? "?"}${grupo ? ` · ${grupo.nome}` : ""}`;
  const semLocal = <span className="sem-local">⚠ sem local</span>;
  const nomeProf = prof?.nome ?? <em>sem professor</em>;
  if (visao === "turma")
    return [<strong key="d">{disc?.nome}{grupo ? ` · ${grupo.nome}` : ""}</strong>, nomeProf, local?.nome ?? semLocal];
  if (visao === "professor") return [<strong key="t">{nomeTurma}</strong>, disc?.nome, local?.nome ?? semLocal];
  return [<strong key="t">{nomeTurma}</strong>, disc?.nome, nomeProf];
}

export default function Montagem() {
  const { grade: gradeAtual } = useGrade();
  const { dados, recarregar } = useDadosGrade(gradeAtual.id);
  const versao = useRef<number>(gradeAtual.versao);
  const [visao, setVisao] = useState<Visao>("turma");
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const [editor, setEditor] = useState<RascunhoAula | null>(null);
  const [mensagem, setMensagem] = useState("");
  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  // A versão acompanha o que foi carregado: a grade é buscada antes dos demais dados.
  useEffect(() => {
    if (dados) versao.current = dados.grade.versao;
  }, [dados]);

  const lista = !dados ? [] : visao === "turma" ? dados.turmas : visao === "professor" ? dados.professores : dados.locais;

  useEffect(() => {
    if (lista.length && !lista.some((x) => x.id === selecionado)) setSelecionado(lista[0].id);
  }, [lista, selecionado]);

  if (!dados) return <p>Carregando…</p>;
  const editavel = dados.grade.editavel;
  const base = `/grades/${dados.grade.id}`;

  /** Envia uma alteração avisando se outro administrador mexeu na grade desde que ela foi aberta. */
  async function enviar<T>(method: string, caminho: string, body?: unknown): Promise<T> {
    const headers = { "X-Grade-Versao": String(versao.current) };
    try {
      const r = await api<T>(caminho, { method, body, headers });
      versao.current += 1;
      return r;
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && e.erros.codigo === "grade_alterada") {
        const ok = confirm(
          "Esta grade foi alterada por outro administrador desde que você a abriu.\n\n" +
            "OK: salvar mesmo assim (o último a salvar vence).\nCancelar: descartar sua alteração e recarregar a grade.",
        );
        if (!ok) {
          await recarregar();
          throw new Cancelado();
        }
        return api<T>(caminho, { method, body, headers: { ...headers, "X-Forcar": "1" } });
      }
      throw e;
    }
  }

  /** Roda a operação e recarrega. Devolve a mensagem de erro (ou null). */
  async function executar(op: () => Promise<unknown>): Promise<string | null> {
    setMensagem("");
    try {
      await op();
      await recarregar();
      setEditor(null);
      return null;
    } catch (e) {
      if (e instanceof Cancelado) {
        setEditor(null);
        return null;
      }
      return textoErro(e);
    }
  }

  function salvarAula(aula: RascunhoAula) {
    const { id, ...campos } = aula;
    return executar(() =>
      id ? enviar("PATCH", `${base}/aulas/${id}`, campos) : enviar("POST", `${base}/aulas`, campos),
    );
  }

  async function soltar(ev: DragEndEvent) {
    const destino = ev.over?.data.current as DadosSlot | undefined;
    const origem = ev.active.data.current as { tipo: "pendente"; disciplina: number } | { tipo: "aula"; aula: Aula };
    if (!destino || !origem || !dados || selecionado == null) return;
    if (origem.tipo === "pendente") {
      setEditor({
        turma: selecionado,
        disciplina: origem.disciplina,
        ...sugestao(dados.aulas, selecionado, origem.disciplina),
        dia: destino.dia,
        horario: destino.horario,
      });
    } else if (origem.aula.dia !== destino.dia || origem.aula.horario !== destino.horario) {
      const erro = await executar(() =>
        enviar("PATCH", `${base}/aulas/${origem.aula.id}`, { dia: destino.dia, horario: destino.horario }),
      );
      if (erro) setMensagem(erro);
    }
  }

  const daVisao = (a: Aula) =>
    visao === "turma" ? a.turma === selecionado : visao === "professor" ? a.professor === selecionado : a.local === selecionado;
  const aulasVisao = dados.aulas.filter(daVisao);

  // Painel de pendentes (só na visão por turma)
  const cargasTurma = visao === "turma" ? dados.cargas.filter((c) => c.turma === selecionado) : [];
  const pendentes = cargasTurma
    .map((c) => {
      const disc = porId(dados.disciplinas, c.disciplina)!;
      const colocadas = aulasColocadas(dados.aulas, c.turma, c.disciplina);
      return { disc, total: c.aulas_semana, falta: c.aulas_semana - colocadas };
    })
    .sort((a, b) => b.falta - a.falta || a.disc.nome.localeCompare(b.disc.nome));
  const totalFalta = pendentes.reduce((s, p) => s + Math.max(p.falta, 0), 0);

  return (
    <DndContext sensors={sensores} onDragEnd={soltar}>
      <p className="so-desktop-aviso aviso">A montagem da grade foi feita para uso no computador.</p>
      <div className="montagem-topo">
        <div className="seg">
          {VISOES.map((v) => (
            <button
              key={v.valor}
              className={visao === v.valor ? "ativo" : ""}
              onClick={() => {
                setVisao(v.valor);
                setSelecionado(null);
              }}
            >
              {v.rotulo}
            </button>
          ))}
        </div>
        <select value={selecionado ?? ""} onChange={(e) => setSelecionado(Number(e.target.value))}>
          {lista.length === 0 && <option value="">Nada cadastrado</option>}
          {lista.map((x) => (
            <option key={x.id} value={x.id}>
              {x.nome}
            </option>
          ))}
        </select>
        {editavel && visao === "turma" && selecionado != null && (
          <button className="btn" onClick={() => setEditor({ turma: selecionado })}>
            + Nova aula
          </button>
        )}
      </div>
      {mensagem && <div className="aviso">{mensagem}</div>}

      <div className="montagem">
        {visao === "turma" && (
          <aside className="pendentes">
            <h3>Aulas pendentes</h3>
            <p className="sub" style={{ margin: "0 0 8px" }}>
              {totalFalta ? `Faltam ${totalFalta} aula(s). Arraste para a grade.` : "Nenhuma aula pendente."}
            </p>
            {pendentes.length === 0 && (
              <p className="vazio" style={{ padding: 8 }}>
                Defina a carga horária da turma na aba “Carga horária”.
              </p>
            )}
            {pendentes.map(({ disc, total, falta }) => (
              <Bloco
                key={disc.id}
                id={`pend-${disc.id}`}
                data={{ tipo: "pendente", disciplina: disc.id }}
                arrastavel={editavel && falta > 0}
                cor={falta > 0 ? disc.cor : "#e2e8f0"}
                corDoTexto={falta > 0 ? corTexto(disc.cor) : "#475569"}
                onClick={() =>
                  editavel &&
                  selecionado != null &&
                  setEditor({ turma: selecionado, disciplina: disc.id, ...sugestao(dados.aulas, selecionado, disc.id) })
                }
              >
                <strong>{disc.nome}</strong>
                <div>
                  {falta > 0 ? `faltam ${falta} de ${total}` : falta === 0 ? `completa (${total})` : `${-falta} a mais que ${total}`}
                </div>
              </Bloco>
            ))}
          </aside>
        )}

        <div className="montagem-grade">
          <GradeSemanal
            horarios={dados.horarios}
            soltavel={editavel && visao === "turma"}
            conteudo={({ dia, horario }) =>
              aulasVisao
                .filter((a) => a.dia === dia && a.horario === horario)
                .map((a) => {
                  const disc = porId(dados.disciplinas, a.disciplina);
                  const cor = disc?.cor ?? "#94a3b8";
                  return (
                    <Bloco
                      key={a.id}
                      id={`aula-${a.id}`}
                      data={{ tipo: "aula", aula: a }}
                      arrastavel={editavel && visao === "turma"}
                      cor={cor}
                      corDoTexto={corTexto(cor)}
                      destaque={a.local == null ? "aviso" : undefined}
                      onClick={() => setEditor(a)}
                    >
                      {linhasDoBloco(a, dados, visao).map((l, i) => (
                        <div key={i}>{l}</div>
                      ))}
                    </Bloco>
                  );
                })
            }
          />
        </div>
      </div>

      {editor && (
        <EditorAula
          key={editor.id ?? `novo-${editor.dia}-${editor.horario}-${editor.disciplina}`}
          dados={dados}
          inicial={editor}
          somenteLeitura={!editavel}
          aoFechar={() => setEditor(null)}
          aoSalvar={salvarAula}
          aoRemover={() => executar(() => enviar("DELETE", `${base}/aulas/${editor.id}`))}
        />
      )}
    </DndContext>
  );
}
