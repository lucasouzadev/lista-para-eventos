"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, recents, type Recent } from "@/lib/client";
import { ListForm } from "./ListForm";

export function Home() {
  const router = useRouter();
  const [mine, setMine] = useState<Recent[]>([]);
  useEffect(() => setMine(recents()), []);
  return (
    <main className="page">
      <span className="logo">lista</span>
      <h1>quem leva o quê?</h1>
      <p className="muted">Crie a lista, mande o link no grupo e cada um coloca o seu. Sem cadastro.</p>
      <ListForm action="Criar lista" placeholder="Churrasco" onSave={async f => {
        const { id } = await api<{ id: string }>("POST", "", f);
        router.push(`/l/${id}`);
      }} />
      {mine.length > 0 && (
        <section>
          <h2>abertas neste aparelho</h2>
          <ul className="recents">{mine.map(r => <li key={r.id}><Link href={`/l/${r.id}`}>{r.title}</Link></li>)}</ul>
        </section>
      )}
    </main>
  );
}
