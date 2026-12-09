<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- Offline: vite-plugin-pwa (generateSW, outDir dist/client) registered only via src/lib/pwa.ts; boletim writes go through the IndexedDB queue in src/lib/fila.ts + src/lib/sync.ts when offline. Why: shop floor loses internet; preview must never get a service worker.
- Programação de produção espelha o app Programação Diária via /api/public/programacao (segredo PLANNER_SYNC_SECRET) e cai na programação manual se vazia. Why: dois bancos separados.
- Employee occurrences carry a selected employee UUID; legacy names resolve only when normalized matching is unique, and database triggers normalize dates and default absence days. Why: online and queued writes must produce the same employee history without ambiguous attribution.
- Initialize new occurrence rows through novaOcorrencia using the current Boletim date; preserve manually entered dates. Why: initial and added rows share the same editable date default.
- Painel turn cards follow factory order 06-12,12-18,18-24,00-06 and mark Monday 00-06 as weekly rest; why: week starts Monday 06h, avoids misdated boletins.
- The production integration returns totals under horarios (12hs,18hs,00hs,06hs), not crew letters; why: the planner tracks production by the four time windows of each 12h–12h cycle.
- Boletim occurrence options come from cadastros tipo 'ocorrencia'; the ficha trigger maps Falta/Atestado to F and Férias/Dispensa to S (1 day default). Why: user-defined debit rules.
