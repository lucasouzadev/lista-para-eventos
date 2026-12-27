import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page">
      <Link href="/" className="logo">lista</Link>
      <h1>esta lista não existe mais</h1>
      <p className="muted">Ela pode ter sido apagada, ou o link veio cortado. Peça o link de novo para quem criou.</p>
      <Link href="/" className="button">Criar uma lista</Link>
    </main>
  );
}
