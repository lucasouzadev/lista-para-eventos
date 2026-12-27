import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { groupItems, joinNames } from "./items.ts";
import type { List } from "./store.ts";
import { totalLabel } from "./text.ts";

export const size = { width: 1200, height: 630 };
const ROWS = 5;
const cut = (s: string, n: number) => ([...s].length > n ? `${[...s].slice(0, n - 1).join("").trim()}…` : s);

const fonts = () =>
  Promise.all([
    readFile(join(process.cwd(), "assets/inter-latin-400-normal.woff")),
    readFile(join(process.cwd(), "assets/inter-latin-700-normal.woff")),
  ]).then(([regular, bold]) => [
    { name: "Inter", data: regular, weight: 400 as const },
    { name: "Inter", data: bold, weight: 700 as const },
  ]);

/** O cartão que o WhatsApp mostra junto do link. Sem lista, é o cartão do site. */
export async function card(list?: List | null) {
  const groups = list ? groupItems(list.items, list.kind) : [];
  const names = list?.kind === "names";
  const shown = groups.length > ROWS ? groups.slice(0, ROWS - 1) : groups;
  const rest = groups.length - shown.length;
  const title = list ? cut(list.title, 30) : "quem leva o quê?";
  const line = { display: "flex", alignItems: "center", gap: 24, borderTop: "2px solid #45433e", height: 74, fontSize: 36 } as const;
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", background: "#1e1d1b", color: "#f5f3ee", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "52px 72px", fontFamily: "Inter" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 32 }}>
        <div style={{ fontSize: groups.length ? (title.length > 22 ? 52 : 68) : list ? 96 : 120, fontWeight: 700, letterSpacing: "-0.05em", lineHeight: 1.05, display: "flex" }}>{title}</div>
        {groups.length > 0 && <div style={{ fontSize: 34, color: "#b3afa6", display: "flex", flexShrink: 0 }}>{totalLabel(groups, list!)}</div>}
      </div>
      {list && !groups.length && <div style={{ fontSize: 40, color: "#b3afa6", display: "flex" }}>Ninguém colocou nada ainda. Comece você.</div>}
      {groups.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column" }}>
          {shown.map(g => (
            <div key={g.key} style={line}>
              <div style={{ fontWeight: 700, display: "flex" }}>{cut(g.name, 26)}</div>
              {g.count > 1 && <div style={{ color: "#ff9a5c", fontWeight: 700, display: "flex" }}>{`${g.count}x`}</div>}
              {!names && <div style={{ color: "#b3afa6", marginLeft: "auto", display: "flex" }}>{cut(joinNames(g.entries.map(e => e.person)), 26)}</div>}
            </div>
          ))}
          {rest > 0 && <div style={{ ...line, color: "#b3afa6" }}>{`e mais ${rest}`}</div>}
        </div>
      )}
      <div style={{ fontSize: 32, color: "#ff9a5c", display: "flex" }}>lista.ponto.club</div>
    </div>,
    { ...size, fonts: await fonts(), headers: { "Cache-Control": "no-store" } },
  );
}
