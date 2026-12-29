<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- All data access goes through `src/lib/chat-api.ts` (service layer); query options live in `src/hooks/use-chat.ts`. Why: workspace rule against fetching from components.
- Server visibility uses `public.user_server_ids()` security-definer helper; joining goes through `join_server(code)` RPC. Why: non-members cannot read servers, and avoids RLS recursion.
- Creating a server auto-adds the owner as member and a `general` channel via trigger. Why: keeps clients simple.
- UI is RTL Arabic (`dir="rtl"` on html); use logical spacing utilities (ps/pe/ms/me/start/end). Why: layout must mirror correctly.
- Optional platform APIs use the explicit contract in `src/lib/nexus-schema.ts` at the chat service boundary, with missing-schema fallbacks; generated types always describe only the live schema. Why: core chat must compile and remain available before optional upgrades are applied.
