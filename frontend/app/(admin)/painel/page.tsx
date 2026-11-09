"use client";

import Link from "next/link";
import { useSessao } from "@/lib/sessao";

export default function Painel() {
  const { escola } = useSessao();

  return (
    <>
      <h1>{escola.nome}</h1>
      <p className="sub">
        Você é {escola.papel === "principal" ? "o administrador principal" : "administrador"} desta escola.
      </p>

      <div className="painel-bloco">
        <h3 style={{ marginTop: 0 }}>Como montar uma grade</h3>
        <ol>
          <li>
            Cadastre os <Link href="/horarios">horários</Link> de aula e intervalos de cada turno e os{" "}
            <Link href="/locais">locais</Link> (salas, laboratórios…).
          </li>
          <li>
            Crie uma <Link href="/grades">grade</Link> (ex.: 2027.1).
          </li>
          <li>Dentro da grade, cadastre turmas, professores e disciplinas.</li>
          <li>Defina quantas aulas de cada disciplina cada turma tem por semana.</li>
        </ol>
      </div>

      <div className="painel-bloco">
        Link público da escola: <code>/escola/{escola.slug}</code>
      </div>
    </>
  );
}
