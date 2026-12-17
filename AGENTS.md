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
- Shift choices, active cycle selection and cycle boundaries are centralized and date-aware in src/lib/producao.ts; the 8h schedule uses 14h–14h and legacy 6h data retains 12h–12h. Why: all production views must agree without reclassifying historical boletins.
- The production integration returns totals under horarios for both legacy and current time windows, not crew letters; why: the planner tracks production by time windows across the schedule transition.
- Boletim occurrence options come from cadastros tipo 'ocorrencia'; the ficha trigger maps Falta/Atestado to F and Férias/Dispensa to S (1 day default). Why: user-defined debit rules.
