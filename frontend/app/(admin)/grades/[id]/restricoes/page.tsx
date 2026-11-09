"use client";

import { DndContext } from "@dnd-kit/core";
import { useCallback, useEffect, useState } from "react";
import { GradeSemanal } from "@/components/GradeSemanal";
import { api, textoErro } from "@/lib/api";
import { useGrade } from "@/lib/grade";
import { DIAS, Horario, TURNOS } from "@/lib/tempo";

type Restricoes = { professor_dois_lugares: boolean; local_duplo: boolean; turmas_juntas_permitido: boolean };
type Item = { id: number; nome: string };
type Indisp = { id: number; dia: number; horario: number } & Record<string, number>;

const OPCOES: { campo: keyof Restricoes; titulo: string; descricao: string }[] = [
  {
    campo: "professor_dois_lugares",
    titulo: "Avisar quando um professor estiver em dois lugares no mesmo horário",
    descricao: "Padrão: ligado.",
  },
  {
    campo: "local_duplo",
    titulo: "Avisar quando um local for ocupado duas vezes no mesmo horário",
    descricao: "Padrão: ligado.",
  },
  {
    campo: "turmas_juntas_permitido",
    titulo: "Permitir turmas juntas com o mesmo professor no mesmo bloco",
    descricao:
      "Mesma disciplina, mesmo professor e mesmo local, em turmas diferentes. Padrão: desligado (avisa quando acontecer).",
  },
];

function MapaIndisponibilidade({
  titulo,
  exemplo,
  campo,
  itens,
  endpoint,
  horarios,
  editavel,
}: {
  titulo: string;
  exemplo: string;
  campo: "professor" | "local";
  itens: Item[];
  endpoint: string;
  horarios: Horario[];
  editavel: boolean;
}) {
  const [sel, setSel] = useState<number | null>(null);
  const [marcadas, setMarcadas] = useState<Indisp[]>([]);
  const [dia, setDia] = useState("todos");
  const [turno, setTurno] = useState("manha");
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => setMarcadas(await api<Indisp[]>(endpoint)), [endpoint]);
  useEffect(() => {
    carregar();
  }, [carregar]);
  useEffect(() => {
    if (itens.length && !itens.some((i) => i.id === sel)) setSel(itens[0].id);
  }, [itens, sel]);

  const doItem = marcadas.filter((m) => m[campo] === sel);
  const achar = (d: number, h: number) => doItem.find((m) => m.dia === d && m.horario === h);

  async function definir(celulas: { dia: number; horario: number }[], indisponivel: boolean) {
    setErro("");
    try {
      for (const c of celulas) {
        const existente = achar(c.dia, c.horario);
        if (indisponivel && !existente)
          await api(endpoint, { method: "POST", body: { [campo]: sel, dia: c.dia, horario: c.horario } });
        if (!indisponivel && existente) await api(`${endpoint}/${existente.id}`, { method: "DELETE" });
      }
      await carregar();
    } catch (e) {
      setErro(textoErro(e));
    }
  }

  function turnoInteiro(indisponivel: boolean) {
    const dias = dia === "todos" ? DIAS.map((_, i) => i) : [Number(dia)];
    const hs = horarios.filter((h) => h.turno === turno && !h.intervalo);
    definir(dias.flatMap((d) => hs.map((h) => ({ dia: d, horario: h.id }))), indisponivel);
  }

  return (
    <div className="painel-bloco">
      <h3 style={{ marginTop: 0 }}>{titulo}</h3>
      <p className="sub" style={{ marginBottom: 12 }}>
        {exemplo} Clique nas células para marcar ou desmarcar.
      </p>
      {itens.length === 0 ? (
        <p className="vazio">Nada cadastrado ainda.</p>
      ) : (
        <>
          <div className="linha-form">
            <label>
              {campo === "professor" ? "Professor" : "Local"}
              <select value={sel ?? ""} onChange={(e) => setSel(Number(e.target.value))}>
                {itens.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.nome}
                  </option>
                ))}
              </select>
            </label>
            {editavel && (
              <>
                <span style={{ width: 16 }} />
                <label>
                  Dia
                  <select value={dia} onChange={(e) => setDia(e.target.value)}>
                    <option value="todos">Todos os dias</option>
                    {DIAS.map((d, i) => (
                      <option key={d} value={i}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Turno
                  <select value={turno} onChange={(e) => setTurno(e.target.value)}>
                    {TURNOS.map((t) => (
                      <option key={t.valor} value={t.valor}>
                        {t.rotulo}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" className="btn" onClick={() => turnoInteiro(true)}>
                  Marcar indisponível
                </button>
                <button type="button" className="btn" onClick={() => turnoInteiro(false)}>
                  Liberar
                </button>
              </>
            )}
          </div>
          {erro && <p className="erro-linha">{erro}</p>}
          <DndContext>
            <GradeSemanal
              horarios={horarios}
              conteudo={({ dia: d, horario: h }) => {
                const marcada = Boolean(achar(d, h));
                return (
                  <button
                    type="button"
                    className={`celula-indisp${marcada ? " marcada" : ""}`}
                    disabled={!editavel}
                    onClick={() => definir([{ dia: d, horario: h }], !marcada)}
                  >
                    {marcada ? "Indisponível" : ""}
                  </button>
                );
              }}
            />
          </DndContext>
        </>
      )}
    </div>
  );
}

export default function RestricoesPagina() {
  const { base, grade } = useGrade();
  const [r, setR] = useState<Restricoes | null>(null);
  const [professores, setProfessores] = useState<Item[]>([]);
  const [locais, setLocais] = useState<Item[]>([]);
  const [horarios, setHorarios] = useState<Horario[]>([]);
  const [erro, setErro] = useState("");

  useEffect(() => {
    Promise.all([
      api<Restricoes>(`${base}/restricoes`),
      api<Item[]>(`${base}/professores`),
      api<Item[]>("/locais"),
      api<Horario[]>("/horarios"),
    ])
      .then(([r, p, l, h]) => {
        setR(r);
        setProfessores(p);
        setLocais(l);
        setHorarios(h);
      })
      .catch((e) => setErro(textoErro(e)));
  }, [base]);

  async function alternar(campo: keyof Restricoes, valor: boolean) {
    setErro("");
    try {
      setR(await api<Restricoes>(`${base}/restricoes`, { method: "PATCH", body: { [campo]: valor } }));
    } catch (e) {
      setErro(textoErro(e));
    }
  }

  if (!r) return <p>{erro || "Carregando…"}</p>;

  return (
    <>
      <p className="sub">
        Configure antes de montar a grade (pode alterar depois). Quebrar uma restrição não bloqueia: o sistema avisa e
        pergunta se você quer manter. As restrições são copiadas junto com a grade.
      </p>
      {erro && <p className="erro-linha">{erro}</p>}
      <div className="painel-bloco">
        {OPCOES.map((o) => (
          <label key={o.campo} className="interruptor">
            <input
              type="checkbox"
              checked={r[o.campo]}
              disabled={!grade.editavel}
              onChange={(e) => alternar(o.campo, e.target.checked)}
            />
            <span className="trilho" />
            <span>
              <strong>{o.titulo}</strong>
              <br />
              <small className="sub">{o.descricao}</small>
            </span>
          </label>
        ))}
      </div>

      <MapaIndisponibilidade
        titulo="Indisponibilidade de professor"
        exemplo="Ex.: João não pode terça de manhã."
        campo="professor"
        itens={professores}
        endpoint={`${base}/indisponibilidades-professor`}
        horarios={horarios}
        editavel={grade.editavel}
      />
      <MapaIndisponibilidade
        titulo="Indisponibilidade de local"
        exemplo="Ex.: Laboratório 1 fechado sexta à noite."
        campo="local"
        itens={locais}
        endpoint={`${base}/indisponibilidades-local`}
        horarios={horarios}
        editavel={grade.editavel}
      />
    </>
  );
}
