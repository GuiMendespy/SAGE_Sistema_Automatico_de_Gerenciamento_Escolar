import Link from "next/link";

export default function Inicio() {
  return (
    <main className="centro">
      <div className="cartao">
        <h1>SAGE</h1>
        <p className="sub">Monte e publique a grade horária da sua escola.</p>
        <Link className="botao" href="/cadastro">
          Cadastrar minha escola
        </Link>
        <div style={{ height: 12 }} />
        <Link className="botao secundario" href="/entrar">
          Já tenho conta — entrar
        </Link>
      </div>
    </main>
  );
}
