# lista

Listas compartilhadas para eventos: cada um abre o link e coloca o que vai levar, sem repetir. Feito para sair do copia e cola no WhatsApp. Publicação prevista em `lista.ponto.club`.

- Endereço opcional (toque para abrir no Google Maps ou Apple Maps) e link opcional em cada item.
- A tela mostra a lista; o resto fica no menu, no botão + e em folhas.
- Várias listas no mesmo link (churrasco, jogos, convidados), cada uma com nome, descrição e limite.
- Reconhece repetidos ("Carvão", "carvao", "2 carvões"), mostra quem já vai levar e conta.
- Compartilha pelo share do celular em texto, imagem ou PDF. A prévia do link mostra a própria lista.
- Sem cadastro: cada navegador guarda um código aleatório, e o banco só conhece o hash dele. Cada pessoa tira o que colocou; quem criou edita tudo.

## Rodar

Precisa de Node 22 e Postgres. Defina `DATABASE_URL`, aplique `schema.sql` e:

```
npm install
npm run dev
npm test          # regras e banco
npm run e2e       # fluxo completo, com o site no ar (BASE_URL)
```

Next.js na Vercel, Postgres no Neon. Prévia e produção usam bancos separados.
