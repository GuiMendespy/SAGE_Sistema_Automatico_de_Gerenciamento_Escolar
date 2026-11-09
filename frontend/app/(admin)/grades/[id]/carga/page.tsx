"use client";

import { useCallback, useEffect, useState } from "react";
import { api, textoErro } from "@/lib/api";
import { useGrade } from "@/lib/grade";

type Turma = { id: number; nome: string };
type Disciplina = { id: number; nome: string; cor: string };
type Carga = { id: number; turma: number; disciplina: number; aulas_semana: number };

export default function CargaHoraria() {
  const { base, grade } = useGrade();
  const [turmas, setTurmas] = useState<Turma[]>([]);
  const [disciplinas, setDisciplinas] = useState<Disciplina[]>([]);
  const [cargas, setCargas] = useState<Carga[]>([]);
  const [erro, setErro] = useState("");
  const [carregado, setCarregado] = useState(false);

  const carregar = useCallback(async () => {
    const [t, d, c] = await Promise.all([
      api<Turma[]>(`${base}/turmas`),
      api<Disciplina[]>(`${base}/disciplinas`),
      api<Carga[]>(`${base}/cargas`),
    ]);
    setTurmas(t);
    setDisciplinas(d);
    setCargas(c);
    setCarregado(true);
  }, [base]);

  useEffect(() => {
    carregar().catch((e) => setErro(textoErro(e)));
  }, [carregar]);

  const valor = (t: number, d: number) => cargas.find((c) => c.turma === t && c.disciplina === d)?.aulas_semana ?? 0;

  async function definir(turma: number, disciplina: number, aulas: number) {
    if (aulas === valor(turma, disciplina)) return;
    setErro("");
    try {
      await api(`${base}/cargas`, { method: "POST", body: { turma, disciplina, aulas_semana: aulas } });
      setCargas(await api<Carga[]>(`${base}/cargas`));
    } catch (e) {
      setErro(textoErro(e));
    }
  }

  if (!carregado) return <p>{erro || "Carregando…"}</p>;
  if (!turmas.length || !disciplinas.length)
    return <p className="vazio">Cadastre turmas e disciplinas para definir a carga horária.</p>;

  return (
    <>
      <p className="sub">Quantas aulas por semana cada turma tem de cada disciplina. Deixe 0 se não tiver.</p>
      {erro && <p className="erro-linha">{erro}</p>}
      <div style={{ overflowX: "auto" }}>
        <table className="tabela">
          <thead>
            <tr>
              <th>Turma</th>
              {disciplinas.map((d) => (
                <th key={d.id}>
                  <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: d.cor, marginRight: 4 }} />
                  {d.nome}
                </th>
              ))}
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {turmas.map((t) => (
              <tr key={t.id}>
                <td>
                  <strong>{t.nome}</strong>
                </td>
                {disciplinas.map((d) => (
                  <td key={d.id}>
                    <input
                      // a key muda com o valor salvo para reiniciar o campo após recarregar
                      key={`${t.id}-${d.id}-${valor(t.id, d.id)}`}
                      type="number"
                      min={0}
                      max={60}
                      defaultValue={valor(t.id, d.id)}
                      disabled={!grade.editavel}
                      onBlur={(e) => definir(t.id, d.id, Number(e.target.value) || 0)}
                    />
                  </td>
                ))}
                <td>{cargas.filter((c) => c.turma === t.id).reduce((s, c) => s + c.aulas_semana, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
