# OfficeActor changes

This fork of [Postiz](https://github.com/gitroomhq/postiz-app) adds what
[OfficeActor](https://officeactor.de) needs to run Postiz for its customers.
This file lists every change against the original project, so upstream releases
can be merged with little effort. Keep it current with every change.

Rules, so that an upstream release merges without conflicts:

- Configure through environment variables before changing code.
- Put everything into OfficeActor's own files, which carry `officeactor` in
  their path. Upstream never touches them.
- Never rewrite or delete lines of an upstream file:
  - to replace or hide a component, add one line to `replacedModules` in
    `apps/frontend/src/officeactor/officeactor.overrides.mjs`;
  - to replace a public file, add one line to `replacedAssets` there;
  - to hide what the surrounding markup leaves behind, add a rule to
    `officeactor.theme.scss`;
  - to refuse a route, add it to `officeactor.blocked.middleware.ts`.
- Where an upstream file has to call OfficeActor's code, it gets a hook: added
  lines only, marked with the comment `OfficeActor:`, so
  `grep -rn "OfficeActor:" apps libraries` lists them.

OfficeActor's repository enforces these rules with
`scripts/tests/postizFork.test.js` (`npm run test:dev`). It compares the fork
with the merged upstream release and fails for a changed upstream file that is
not listed below, for a hook that replaces upstream lines, and for an override
or hiding rule that no longer matches upstream's code.

Based on the upstream release v2.31.0 (merged on 2026-12-30).

## Hooks in upstream files

Added lines only; the one exception is marked.

| File | Hook | Reason |
| --- | --- | --- |
| `apps/backend/src/app.module.ts` | Imports `OfficeActorModule` (one import line, one entry in `imports`). | Mounts the OfficeActor bridge without touching `ApiModule`'s controller lists or its `AuthMiddleware`. |
| `apps/backend/src/services/auth/providers/oauth.provider.ts` | `getUser` rejects a userinfo response without a non-empty `sub` and `email`. | Users are looked up by `providerId`; an undefined `sub` drops that filter and would sign in an arbitrary `GENERIC` user. |
| `apps/frontend/next.config.js` | Calls `applyOfficeActorOverrides(nextConfig)`. | Replaced modules and public files (see below). |
| `apps/frontend/src/proxy.ts` | Calls `officeActorSignIn` after the `/auth/logout` handling (one import, four lines). | Sign-in through OfficeActor as plain server redirects, without a Postiz page in between (see below). |
| `libraries/react-shared-libraries/src/helpers/variable.context.tsx` | Optional `logoutUrl` variable. | Passes `POSTIZ_LOGOUT_URL` to the logout button. |
| `apps/frontend/src/app/(app)/layout.tsx` | Passes `POSTIZ_LOGOUT_URL` as `logoutUrl`, and renders `OfficeActorTitle` in `<head>`. | As above, and "OfficeActor" instead of "Postiz" in the browser tab. |
| `apps/frontend/src/components/layout/logout.component.tsx` | After logging out, goes to `logoutUrl` when it is set. | Logging out of Postiz also ends the OfficeActor session; otherwise automatic sign-in would log the user straight back in. |
| `apps/frontend/src/app/global.scss` | Loads `officeactor.theme.scss` right after `colors.scss` (one `@use` line). | OfficeActor's colors (see Branding below). |
| `apps/frontend/src/components/platform-analytics/analytics.chart.tsx` | Calls `paintOfficeActorLine(chart)` right after the chart is created (one import, one call). | The analytics chart is drawn on a canvas, which the CSS theme does not reach; its line and fill become OfficeActor's pink. (Until v2.26.0 the same hook sat in `components/analytics/chart-social.tsx`, which v2.30.0 deleted.) |
| `apps/frontend/src/app/(app)/(preview)/p/[id]/page.tsx` | The title is "OfficeActor Preview". **Replaces one upstream line.** | Link previews of shared posts read the title without running a script. |
| `libraries/nestjs-libraries/src/chat/tools/tool.list.ts` | Adds `...officeActorTools` at the end of `toolList` (one import, one entry). | OfficeActor's connector reads and changes one post (see Tools for OfficeActor's connector). |
| `libraries/nestjs-libraries/src/chat/chat.module.ts` | Imports `OfficeActorToolsModule` (one import line, one `imports` line). | Provides the service and repository those tools need. |

## Replaced modules and public files

`officeactor.overrides.mjs` sets Turbopack's `resolveAlias`, so an import of
`@gitroom/frontend/<module>` loads OfficeActor's file under
`apps/frontend/src/officeactor/overrides/`, and adds `beforeFiles` rewrites, so a
request for a public file is answered from `apps/frontend/public/officeactor/`.
The upstream files stay as they are. The build stops when a listed file no
longer exists, and with webpack (`--webpack`), which the aliases do not reach.

| Upstream module or file | Replaced by | Effect |
| --- | --- | --- |
| `components/new-layout/logo` | `overrides/logo.tsx` | OfficeActor's logo in the left menu and on `/oauth/authorize`. |
| `components/ui/logo-text.component` | `overrides/logo-text.component.tsx` | OfficeActor's logo on the sign-in and billing screens. |
| `components/layout/impersonate` | `overrides/hidden.tsx`, which renders nothing | No impersonation bar: OfficeActor's customers and admins do not act as other users. The theme removes the room the left menu keeps for the bar. |
| `components/layout/streak.component` | `overrides/hidden.tsx` | No posting streak, which is not part of the offer. The theme removes the separator that followed it. |
| `components/settings/authentication.component`, `components/settings/delete-account.component` | `overrides/hidden.tsx` | Global Settings show neither the sign-in method nor "Delete Account". Sign-in and accounts belong to OfficeActor; deleting would detach the user from its OfficeActor identity. Since v2.30.0 the deletion link page (`/delete-account/<token>`) takes its confirmation from the same module, since v2.31.0 under the name `useDeleteAccountConfirm` (before: `useConfirmDeleteAccount`); `hidden.tsx` exports both, and both never agree, so that page deletes nothing either. Without the name the page imports, the frontend build fails. |
| `components/launches/polonto` | `overrides/hidden.tsx` | No Polotno design editor: it is a commercial SDK that needs a paid license in production, and `NEXT_PUBLIC_POLOTNO` is not set. Its code is no longer loaded; the theme hides its two buttons, "Design Media" in the post editor and "Editor" next to a channel's cover image. |
| `components/settings/teams.component` | `overrides/teams.component.tsx` | Wraps the upstream member list in `.oa-team-readonly`, where the theme hides the invitation text, "Add another member" and "Remove". Members come from OfficeActor's projects. |
| `/favicon.ico` | `public/officeactor/favicon.ico` | OfficeActor's favicon (`FE/public/favicon-v6.ico` in OfficeActor's repository). |
| `/postiz.svg` | `public/officeactor/mark.svg` | OfficeActor's mark on shared post previews (`FE/public/assets/oa-mark.svg` in OfficeActor's repository, its `viewBox` cropped to the artwork). The theme hides Postiz's lettering next to it and shows the mark with its letters 48px wide. |
| `/no-channels-colors.svg`, `/peoplemarketplace.svg` | The same names under `public/officeactor/` | Purple replaced by pink tints, pink and Meerblau. The illustrations are shown as `<img>`, which the CSS theme does not reach. |

## Added files

| File | Purpose |
| --- | --- |
| `apps/frontend/src/officeactor/officeactor.overrides.mjs` | The lists `replacedModules` and `replacedAssets`, and `applyOfficeActorOverrides`, which applies them to the Next configuration (see above). |
| `apps/frontend/src/officeactor/overrides/` | The files that replace upstream modules: `logo.tsx`, `logo-text.component.tsx`, `teams.component.tsx` and `hidden.tsx`. |
| `apps/frontend/public/officeactor/` | The files that replace upstream public files. |
| `apps/backend/src/officeactor/officeactor.module.ts` | Registers the bridge controller, guard, service and repository and the open controller, and applies `OfficeActorBlockedMiddleware`; mounts nothing in `MCP_ONLY` mode, like `ApiModule`. |
| `apps/backend/src/officeactor/officeactor.blocked.middleware.ts` | Refuses upstream routes for actions OfficeActor manages with 403 (see below), without changing their controllers. |
| `apps/frontend/src/officeactor/officeactor.proxy.ts` | Sign-in through OfficeActor on the server: redirect to OfficeActor, redeem the returned code, loop guard (see below). |
| `apps/backend/src/officeactor/officeactor.guard.ts` | Requires `Authorization: Bearer <OFFICEACTOR_BRIDGE_SECRET>`; answers 404 when the secret is missing or shorter than 32 characters. |
| `apps/backend/src/officeactor/officeactor.controller.ts` | Bridge routes under `/officeactor` (see below). Excluded from Swagger. |
| `apps/backend/src/officeactor/officeactor.open.controller.ts` | Public `GET /oa-open/:id` for OfficeActor's "Social Media" button (see below). Excluded from Swagger. |
| `libraries/nestjs-libraries/src/database/prisma/officeactor/officeactor.service.ts` | Validates ids, upserts users, organizations and memberships, deactivates users, keeps OfficeActor admins in every organization, hands out an organization's API key for OfficeActor's connector gateway. |
| `libraries/nestjs-libraries/src/database/prisma/officeactor/officeactor.repository.ts` | Prisma queries for the service, selecting only the fields it needs. |
| `libraries/nestjs-libraries/src/chat/tools/officeactor.channel.states.tool.ts`, `officeactor.media.delete.tool.ts`, `officeactor.media.rename.tool.ts`, `officeactor.post.details.tool.ts`, `officeactor.post.update.tool.ts` | The MCP tools `officeActorChannelStatesTool`, `officeActorMediaDeleteTool`, `officeActorMediaRenameTool`, `officeActorPostDetailsTool` and `officeActorPostUpdateTool` (see below). |
| `libraries/nestjs-libraries/src/chat/tools/officeactor.tool.list.ts` | `officeActorTools`, the list of these tools, and `OfficeActorToolsModule`, which provides what they need. |
| `libraries/nestjs-libraries/src/database/prisma/officeactor/officeactor.posts.service.ts` | `OfficeActorPostsService`: reads one post completely and changes it through `PostsService`, keeping its Temporal workflow in step. |
| `libraries/nestjs-libraries/src/database/prisma/officeactor/officeactor.posts.repository.ts` | Reads the library rows (id, path, original name) behind the media of a post. |
| `libraries/nestjs-libraries/src/database/prisma/officeactor/officeactor.media.service.ts`, `officeactor.media.repository.ts` | `OfficeActorMediaService`: renames a library file, and deletes it unless a post still needs it. |
| `libraries/nestjs-libraries/src/dtos/officeactor/officeactor.dto.ts` | Request validation and the shared `sub` pattern. |
| `.github/workflows/officeactor-image.yml` | Builds and pushes the image OfficeActor deploys on Render (see below). |
| `var/docker/officeactor-start.sh` | Start command on Render and in OfficeActor's local stack (see below). |
| `apps/frontend/src/officeactor/officeactor.theme.scss` | OfficeActor's colors over Postiz's theme (see Branding below). |
| `apps/frontend/src/officeactor/officeactor.logo.tsx` | `OfficeActorMark`, OfficeActor's oA* mark, framed on its letters. |
| `apps/frontend/src/officeactor/officeactor.title.tsx` | `OfficeActorTitle`, the inline script that renames the browser tab. |
| `apps/frontend/src/officeactor/officeactor.chart.ts` | `paintOfficeActorLine`, which sets a chart's line and fill to OfficeActor's pink and redraws it. |
| `OFFICEACTOR-CHANGES.md` | This file. |

## OfficeActor bridge

Server-to-server API for OfficeActor's backend; Postiz's UI does not use it.
Through the bundled nginx it is reachable at `/api/officeactor/...`.

- **Environment:** `OFFICEACTOR_BRIDGE_SECRET`, a random value of at least 32
  characters (the guard checks only the length). Unset, every bridge route
  answers 404 and does nothing.
- **Identity:** OfficeActor accounts are Postiz users with `providerName =
  GENERIC` and `providerId = <sub>`, where `<sub>` is `creator:<id>`,
  `business:<id>` or `admin:<id>` (lowercase MongoDB ObjectId). OfficeActor's
  OAuth login must return exactly the same value as `sub`, so Postiz signs these
  users in directly. They have no password; Postiz's password login and reset
  only look at `LOCAL` accounts.
- **Admins:** an `admin:` user is a Postiz super admin and a `SUPERADMIN` member of
  every organization. Both the user call and the organization call restore that,
  so whichever runs last completes it. The bridge never removes an admin from an
  organization; deactivating the user does.
- **Roles:** OfficeActor uses `ADMIN` for businesses and creators. Postiz only lets
  a member remove members of the same or a lower role, so they cannot remove the
  `SUPERADMIN` admins.
- **Ending access:** Postiz sessions do not expire, but `AuthMiddleware` rejects
  deactivated users on their next request. `DELETE /users/:sub` therefore ends
  access at once.

| Route | Body | Result |
| --- | --- | --- |
| `GET /officeactor/users/:sub` | – | `{ sub, activated, organizations }`, where `organizations` counts enabled memberships of organizations that are not deleted. 404 if unknown. OfficeActor's login checks it before signing a user in. |
| `PUT /officeactor/users/:sub` | `{ email, name }` | Creates an activated user without an organization, or updates email and name and reactivates it. 409 if another account has the email. |
| `DELETE /officeactor/users/:sub` | – | Deactivates the user, removes super-admin rights and all memberships. `{ deactivated: false }` if unknown. |
| `PUT /officeactor/organizations/:id` | `{ name }` | Creates the organization with OfficeActor's UUID, or renames it; adds all active admins. |
| `GET /officeactor/organizations/:id` | – | Name and members (`sub`, `email`, `role`, `disabled`), without deleted accounts. |
| `GET /officeactor/organizations/:id/connector-key` | – | `{ key }`: the organization's API key, the one `/mcp` and the public API take (`Organization.apiKey`, as stored). OfficeActor's connector gateway calls Postiz's MCP endpoint with it and keeps it in memory only. An organization without a key gets one first, as Postiz creates them; an existing key is never changed. `Cache-Control: no-store`. 404 if unknown or deleted. |
| `PUT /officeactor/organizations/:id/members/:sub` | `{ role: "SUPERADMIN" \| "ADMIN" }` | Adds or updates the membership and re-enables it. Admins always get `SUPERADMIN`. 404 if user or organization is missing. |
| `DELETE /officeactor/organizations/:id/members/:sub` | – | Removes the membership; `{ removed: false }` if there was none. 409 for admins. |

Every call can be repeated, also concurrently: identical calls racing each
other all succeed and create one row. Invalid `sub`, organization id, email,
name or role → 400; missing or wrong secret → 401. OfficeActor should still send
the calls for one `sub` one after another: `providerId` has no unique index.

## Tools for OfficeActor's connector

OfficeActor's connector gateway calls Postiz's MCP endpoint with the key of
`connector-key`. Upstream has no tool that reads a post completely, none that
changes its text, comments, time or state, none that renames or deletes a file
of the media library, and `integrationList` does not say whether a channel's
login expired, so the fork adds five:

| Tool | What it does |
| --- | --- |
| `officeActorChannelStatesTool` | Per connected channel: `refreshNeeded`, `disabled` and `pageMissing` (`IntegrationService.needsPageSelection`), with the account name. Read-only; tokens are not even read (`getIntegrationsList`). |
| `officeActorMediaDeleteTool` | Removes one file from the media library as the dashboard does (`deletedAt`; the stored file stays, so published posts keep it). A file that a scheduled post, a draft or a repeating post uses, also in a comment, as a cover or in the settings, stays: `deleted: false` and the first ten of these posts. |
| `officeActorMediaRenameTool` | Sets `originalName`, the name `mediaListTool` and the dashboard show and search. |
| `officeActorPostDetailsTool` | One post by `id`: content and media of the post and of every comment (library id, original name, path, alternative text, cover), settings, publish date, state, the error as the calendar words it, the platform's link and the repeat interval. Read-only; no token leaves the service. |
| `officeActorPostUpdateTool` | Changes `content`, `comments` (the full new list; an `id` keeps that comment with its media), `attachments`, `settings` (merged), `date` and `type` (`schedule` or `draft`) of one post. What is left out stays, tags, group and repeat interval included. |

- **Who sees them:** all are `mcpOnly`, so Postiz's in-app agent and its
  self-hosted relay do not get them, and `available()` needs
  `OFFICEACTOR_BRIDGE_SECRET`. They are listed only on an organization's own MCP
  endpoint. A user who connects an AI client there with the organization's API
  key sees them as well; they do nothing the same user cannot do in the
  calendar.
- **What can change in posts:** scheduled posts and drafts. A published or failed post
  is refused, and so is a scheduled one due in less than a minute, because
  its workflow may wake up meanwhile.
- **Checks:** those of `PostsService.updateUnpublishedPost`; a draft may be
  incomplete, a scheduled post may not. Nothing is saved when one fails.
- **Link preview cards (since v2.31.0):** saving goes through
  `PostsService.createPost`. When the organization switched on automatic link
  preview cards (Global Settings, off by default), a Facebook or LinkedIn post
  without media whose settings have no `url` gets the first link of its text
  as the card, also when only the time or the state changes. Upstream's
  `postDateTool` and dragging in the calendar go through `changeDate` and add
  none. A stored `url` stays, even when the text changes; an empty one means
  no card.
- **Workflow:** `postWorkflowV113` reads the time once, when it starts, and the
  content when it wakes up. A change of content therefore leaves it alone. For
  a change of time or state the service ends the waiting run, asks Temporal
  directly whether it is gone, saves, and waits until the new run is there.
  - A run that cannot be ended refuses the change before anything is saved,
    so a post never goes out at its old time or twice.
  - When saving fails, the post is scheduled again as its row says.
  - `publishing: false` in the answer: saved, but no run was found. The hourly
    `missingPostWorkflow` then publishes the post late.
- **After an upstream merge:** check `PostsService.createPost` (`type`,
  `keepGroup`, what it adds to settings), `startWorkflow` and what the post
  workflow reads after its sleep. OfficeActor's
  `scripts/tests/postizPostUpdate.test.js` covers the service with stand-ins,
  `postizGateway.integration.test.js` the whole way.

## Opening an organization from OfficeActor

OfficeActor's "Social Media" button links to `<Postiz URL>/api/oa-open/<organization id>`.

- **Behaviour:** for a valid UUID, the route sets the `showorg` cookie with
  exactly the options of `/user/change-org` (domain from `FRONTEND_URL`,
  `secure`, `httpOnly` and `sameSite: none` unless `NOT_SECURED`, one year)
  and redirects to `${FRONTEND_URL}/`. An invalid id only redirects.
- **Signed out:** the cookie survives the sign-in through OfficeActor, because
  login sets only `auth`, so the user lands in the chosen organization.
- **Why public:** like `/user/change-org` it only stores a preference.
  `AuthMiddleware` ignores an id that is not one of the user's organizations and
  falls back to the first one with a subscription, then to the first one
  (without billing always the first one). It needs neither the bridge secret
  nor a session.
- **Prefix:** `oa-open` deliberately does not start with `officeactor`, so a
  later restriction of `/api/officeactor` to OfficeActor's servers leaves the
  button working.

## Sign-in through OfficeActor

OfficeActor is the generic OAuth provider. Its login only lets through users the
bridge created that are activated and belong to at least one organization,
because Postiz registers unknown users with an organization of their own and
signs users without an organization out again.

- **`POSTIZ_OAUTH_AUTO_LOGIN=true`:** `officeactor.proxy.ts` handles every page
  request without a session, the `/auth` pages included, so no Postiz sign-in
  page renders:
  - It asks the backend for the login link (`GET /auth/oauth/GENERIC`, which
    sets `oauth_state`) and redirects there, remembering the requested path for
    ten minutes (`oa_return`, relative paths only).
  - OfficeActor returns to `/settings?code=…&state=…`; the proxy posts code and
    state with the visitor's cookies to `POST /auth/oauth/GENERIC/exists` and
    passes its `auth` cookie on in a redirect to the remembered path or `/`.
    The backend's Set-Cookie headers are appended after every
    `response.cookies` change, which would otherwise drop them.
  - The visitor's cookies go to the backend without `org`, Postiz's invitation
    cookie: since v2.26.0 this route adds whoever signs in to the invitation's
    organization, and memberships come from OfficeActor's projects only. (An
    invitation is signed with `JWT_SECRET` and only the refused
    `POST /settings/team` issues one, so none exists.)
  - Unknown users (`token` instead of `login`) and failures go to
    `POSTIZ_OAUTH_AUTH_URL?fehler=anmeldung`. A counter cookie (`oa_sign_in`,
    60 seconds) sends the fourth sign-in within a minute to `?fehler=schleife`,
    for example when Postiz signs a user without an organization out again.
  - The backend also refuses Postiz's own `POST /auth/login`, `/auth/register`,
    `/auth/forgot`, `/auth/forgot-return`, `/auth/activate` and
    `/auth/resend-activation`. To use Postiz without OfficeActor, unset the
    variable.
- **`POSTIZ_LOGOUT_URL`:** where the browser goes after logging out of Postiz.
  OfficeActor's `/abmelden` ends its own session there. Unset, Postiz goes to `/`
  as before.
- The upstream variables `POSTIZ_GENERIC_OAUTH`, `POSTIZ_OAUTH_AUTH_URL`,
  `POSTIZ_OAUTH_TOKEN_URL`, `POSTIZ_OAUTH_USERINFO_URL`, `POSTIZ_OAUTH_CLIENT_ID`,
  `POSTIZ_OAUTH_CLIENT_SECRET` and `NEXT_PUBLIC_POSTIZ_OAUTH_DISPLAY_NAME`
  configure the provider itself. Leave `POSTIZ_GENERIC_OAUTH` unset to turn it
  off: any non-empty value, even `false`, turns it on.

## Features OfficeActor manages

`OfficeActorBlockedMiddleware` answers 403 (`Das wird über OfficeActor
verwaltet.`) for these routes, whatever the user's role; the UI hides them:

- team: `POST /settings/team` (invite), `POST /settings/team/add` (super admins
  add by email), `DELETE /settings/team/:id`, `POST /user/join-org`
- impersonation: `GET` and `POST /user/impersonate`
- `POST /user/delete-account`
- `POST /public/delete-account-link/delete` (since v2.31.0): there a deletion
  link is redeemed without a session, the signed link alone is the proof
- with `POSTIZ_OAUTH_AUTO_LOGIN=true`: Postiz's own sign-in routes (above)

Left open on purpose (decided on 2026-12-21, with v2.30.0):

- `PUT /settings/team/:id`: a super admin, which only OfficeActor's admins are,
  changes a member's role between `USER` and `ADMIN`; Teams shows the role
  selector for them. The next `PUT /officeactor/organizations/:id/members/:sub`
  sets the role OfficeActor gives again.
- `POST /user/impersonate/send-deletion-link`: only a super admin with an
  `impersonate` cookie or header can send a deletion link. The routes that set
  it are refused, but `AuthMiddleware` still accepts one set by hand, so a link
  is not impossible. It deletes nothing: the route that redeems it is refused
  (above), and the link page's confirmation never agrees (see Replaced
  modules).
- `POST /public/delete-account-link`: only tells the holder of a signed link
  whether it is valid and which account it belongs to.

`POST /user/delete-account-link` and `/check`, open with v2.30.0, no longer
exist in v2.31.0.

Routes that `ApiModule`'s `AuthMiddleware` covers still answer 401 without a
session. Not changed, because already off without billing or a Sentry DSN: the
Chrome extension link and the feedback button. Also off since v2.30.0 without
their variables: comment automations (`AUTOMATIONS_VERIFY_TOKEN`), the review
request banner and emails (only with `STRIPE_PUBLISHABLE_KEY`), and the X,
LinkedIn and Google Tag Manager trackers (`NEXT_PUBLIC_X_PIXEL`,
`NEXT_PUBLIC_LINKEDIN_PIXEL`, `NEXT_PUBLIC_GTM_ID`).

## Branding

Postiz looks like OfficeActor: pink `#e91e63` for buttons, active items and the
logo, Meerblau `#005aff` as the second accent (secondary buttons, selected
options, highlights, where Postiz uses magenta), and the neutrals of OfficeActor's
dark website. The light mode keeps Postiz's layout with the same accents.

- **No upstream colors are edited.** `officeactor.theme.scss` overrides the
  variables of `colors.scss` for `.dark` and `.light`, and redirects every
  hardcoded purple that Postiz uses: Tailwind classes such as `bg-[#612BD3]` by
  their escaped class name, SVG attributes and inline styles by attribute
  selectors. Its selectors start with `html:root`, so they win over Postiz's
  rules wherever they end up in the bundle.
- **Logo:** `OfficeActorMark` frames only the letters "oA" and lets the star
  overflow to the top right, so layouts center the letters. In the left menu
  they sit in the middle of the menu column and on the middle line of the top
  bar.
- **Left menu:** 80px wide instead of 64px (96px panel), so German labels such
  as "Einstellungen" fit. The theme also keeps the menu column from growing
  past that width, which moved the logo and icons to the right.
- **Browser tab:** `OfficeActorTitle`, an inline script in `<head>`, rewrites
  `document.title` while the page is parsed and after every navigation, so the
  pages keep their upstream `metadata.title`.
- **Not changed:** the font, texts that mention Postiz, emails, the chat widgets
  of the backend's MCP apps, status colors and other brands' colors (Stripe,
  Farcaster, Facebook's text-post backgrounds). The public page for connecting
  a channel through a link (`/integrations/connect/<token>`, since v2.26.0)
  shows OfficeActor's mark and colors, and its texts still name Postiz.

After merging an upstream release:

1. A conflict can only come up where upstream changed the lines right next to a
   hook: keep both sides. Replaced modules and public files cannot conflict,
   because their upstream files are untouched.
2. In OfficeActor's repository, run `npm run test:dev`.
   - `scripts/tests/postizFork.test.js` names an override whose upstream module
     moved or is imported differently, and a hiding rule whose markup changed.
   - `scripts/tests/postizBranding.test.js` lists purple classes, colors and
     `colors.scss` variables that the theme does not cover yet, and checks the
     hooks above. Add what it names to `officeactor.theme.scss`; a color of
     another brand goes on the test's own list instead.
3. Look at the calendar, the post editor and the settings in both modes, with
   the browser in German, and check that what OfficeActor hides is still hidden
   (see Features OfficeActor manages).

## Deployment on Render

OfficeActor runs this fork on Render from an image built here. The Render setup
itself (Blueprint, environment) lives in OfficeActor's repository.

- **Image:** `.github/workflows/officeactor-image.yml` builds `Dockerfile.dev` for
  `linux/amd64` on every push to `main` and pushes
  `ghcr.io/officeactor/officeactor_postiz` with the tags `main` and the commit
  SHA. It passes no build argument, like OfficeActor's local build, so
  `NEXT_PUBLIC_VERSION` stays empty. The job only runs in
  `officeactor/OfficeActor_Postiz`. Render does not redeploy when the tag moves;
  a deploy is started by hand.
- **Start command:** `sh /app/var/docker/officeactor-start.sh` replaces the
  image's `CMD` and then runs the same nginx and pm2 start.
  - It unsets `PORT`. Render sets it to the port it sends public traffic to,
    which is nginx (5000), but `apps/backend/src/main.ts` reads `PORT` too and
    has to stay on 3000, where nginx expects the backend.
  - It sets `TEMPORAL_ADDRESS` to `$TEMPORAL_HOST:7233` when only
    `TEMPORAL_HOST` is given, because Render passes another service's host
    name without a port.
