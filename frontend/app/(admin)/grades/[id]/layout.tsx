"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, textoErro } from "@/lib/api";
import { Grade, GradeProvider, ROTULO_ESTADO } from "@/lib/grade";

const ABAS = [
  { seg: "restricoes", rotulo: "Restrições" },
  { seg: "turmas", rotulo: "Turmas" },
  { seg: "professores", rotulo: "Professores" },
  { seg: "disciplinas", rotulo: "Disciplinas" },
  { seg: "carga", rotulo: "Carga horária" },
  { seg: "montagem", rotulo: "Montagem" },
];

export default function GradeLayout({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const caminho = usePathname();
  const [grade, setGrade] = useState<Grade | null>(null);
  const [erro, setErro] = useState("");

  const recarregarGrade = useCallback(async () => {
    try {
      setGrade(await api<Grade>(`/grades/${id}`));
    } catch (e) {
      setErro(textoErro(e));
    }
  }, [id]);

  useEffect(() => {
    recarregarGrade();
  }, [recarregarGrade]);

  if (erro) return <p className="erro-linha">{erro}</p>;
  if (!grade) return <p>Carregando…</p>;

  return (
    <GradeProvider value={{ grade, recarregarGrade, base: `/grades/${grade.id}` }}>
      <p style={{ margin: "0 0 4px" }}>
        <Link href="/grades">← Grades</Link>
      </p>
      <h1>
        {grade.nome} <span className={`selo ${grade.estado}`}>{ROTULO_ESTADO[grade.estado]}</span>
      </h1>
      {!grade.editavel && (
        <div className="aviso" style={{ marginTop: 12 }}>
          Esta grade está {ROTULO_ESTADO[grade.estado].toLowerCase()} e não pode ser editada diretamente. Para
          alterá-la, faça uma cópia.
        </div>
      )}
      <nav className="abas" style={{ marginTop: 12 }}>
        {ABAS.map((a) => (
          <Link
            key={a.seg}
            href={`/grades/${grade.id}/${a.seg}`}
            className={caminho.endsWith(`/${a.seg}`) ? "ativo" : ""}
          >
            {a.rotulo}
          </Link>
        ))}
      </nav>
      {children}
    </GradeProvider>
  );
}
