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

## AYNI architecture rules
- Roles live only in `user_roles` and are checked via `has_role()` security-definer function — avoids privilege escalation and RLS recursion.
- Signup data (role, name, phone, workshop) is passed as auth metadata and materialized by the `handle_new_user` trigger; admin role can never be self-assigned — keeps writes server-side.
- Role-gated pages wrap content in `ProtectedRoute` and set `ssr: false` — session lives in browser storage.
- Form rules live in `src/lib/validation.ts` with tests in `src/test/validation.test.ts` — single source for client validation.
- UBIGEO lives in `ubigeo_departments/provinces/districts` keyed by INEI codes; `addresses` uses composite FKs (district+province, province+department) so the database rejects mismatched combinations.
- One default address per user is enforced by a partial unique index; switching goes through `set_default_address()` and deleting the default promotes the newest remaining address via trigger.
- Profile email is not client-updatable (column-level UPDATE grant on full_name/phone/avatar_url only).
- Buyer area is the `/mi-cuenta` layout route (sidebar + Outlet) with child routes per section.
