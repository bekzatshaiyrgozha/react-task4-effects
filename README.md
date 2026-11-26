# Mini Library — Task 8: Redux Toolkit (+ Task 7 PWA)

The Task 4 React app (Mini Library): an installable PWA that works offline (Task 7),
refactored to **Redux Toolkit** for global state and async operations (Task 8).

**Live demo:** https://react-task4-effects.vercel.app

## Features

### From previous homework (Task 4, kept as-is)
- Book list loaded with `useEffect` (search, sort A→Z / Z→A, pagination), Reload button
- Book details loaded with `getItem(id)`, 8 fields per book
- Create / Edit / Delete, Borrow / Return
- Loading, error ("Try again"), empty and success states
- Race conditions handled with `ignore` flags, `busyIds` for conflicting actions
- Fake API (`src/api/fakeApi.js`) with random delays and errors, data in `localStorage`

### New in Task 7
- **Routing** (`react-router`): `/` library, `/discover` search, `/discover/:workId` details, `/dashboard`, `/favorites`, `/login`, `/offline`
- **Discover**: public [Open Library API](https://openlibrary.org/developers/api) list + details, "Add to my library"
- **Dashboard**: stats cards, books by genre, borrowed-books table, offline storage panel (caches, entries, quota, version)
- **Responsive navigation** with a hamburger menu on phones

## Redux Toolkit (Task 8)

`src/main.jsx` wraps the app in `<Provider store={store}>` (store: `src/app/store.js`, built with `configureStore`).

### Folder structure

| Layer | Folder |
|---|---|
| Redux logic (slices, thunks, selectors) | `src/features/*` |
| API services (no React, no Redux) | `src/api/books.js` (fake API), `src/api/openLibrary.js` (public API) |
| Custom hooks (connect UI to Redux) | `src/hooks/` — `useBooksList`, `useBookDetails`, `useWorkSearch`, `useWorkDetails`, `useFavorites`, `useDebouncedValue` |
| UI | `src/pages/`, `src/components/`, `src/layout/` |
| Authentication | `src/auth/AuthContext.jsx` (Context, not Redux) + `ProtectedRoute.jsx` |

### Slices

| Slice | State | Why it is global |
|---|---|---|
| `books` | normalized books (`createEntityAdapter`), cached lists per query (`lists[key] = { ids, total, status, error, requestId, stale }`), `details`, `busyIds` | used by Library, Dashboard and Discover ("Add to my library") |
| `discover` | Open Library `works` by id, cached `searches[key]`, `details[id]` (authors, fromCache) | search results and details are reused when you go back — no new request |
| `favorites` | `byUser[username][workId]` — saved to localStorage | personalized feature, used in Discover, details, Favorites, Dashboard |
| `app` | `online`, `updateReady`, `offlineReady`, `canInstall`, `installed` | PWA / connectivity flags shown in the header on every page |
| `notifications` | current toast | toasts after mutations, shown by the layout |

Lists only store **ids**; each book / work exists once (no duplicated state).

### Thunks (`createAsyncThunk`)

| Thunk | Type | Notes |
|---|---|---|
| `fetchBooks(params)` | list fetching | search, status filter, sort, pagination; `condition` skips a request when the same list is loading or fresh |
| `fetchBookById({ id })` | details fetching | `requestId` check ignores old responses when the user switches books quickly |
| `createBook`, `updateBook` (edit, borrow / return), `deleteBook` | mutations | `busyIds` blocks conflicting actions; on success all lists are marked `stale` → the visible list refetches |
| `searchWorks({ query, page, sort })` | list fetching (public API) | cached per query for 5 min, `rejectWithValue({ offline })` |
| `fetchWorkDetails({ id })` | details fetching (public API) | loads the work and its authors |

Every thunk handles `pending` / `fulfilled` / `rejected` in `extraReducers`.
`notifications` uses `addMatcher` on the mutation thunks to show toasts, and `app` uses
`isRejectedWithValue` to switch the indicator to "Offline".

Loading, errors (with **Try again** = `force: true`), empty results, retries and stale requests
(`meta.requestId`) are handled for every list and details view.

### Selectors

| Selector | Memoized | Used for |
|---|---|---|
| `selectBooksForList(state, params)` | ✅ `createSelector` | ids of a list → book objects |
| `selectLibraryStats(state)` | ✅ `createSelector` | dashboard totals, genres, borrowed books |
| `selectSearchResults(state, params)` | ✅ `createSelector` | Open Library results |
| `selectFavoritesForUser(state, username)` | ✅ `createSelector` | favorites of the logged-in user, newest first |
| `selectBooksList`, `selectBookDetailsState`, `selectIsBookBusy`, `selectIsFavorite`, `selectPwa`, `selectToast` | — | simple reusable selectors |

### Local state on purpose
Form inputs, the open/closed modal, the mobile menu, the search text before debounce, and the
login form stay in `useState`. Authentication is in `AuthContext`.

### URL, debounce, filters
Library: `/?q=abai&status=borrowed&sort=year-desc&page=2&book=3` — search is debounced (400 ms),
filters / sort / page / selected book are in the URL, so reload, back/forward and offline reopen work.
Discover: `/discover?q=tolkien&sort=new&page=2`, debounced typing (600 ms).

### Authentication (demo)
`/login` — any username (3+ chars) and password (4+ chars); the session (not the password) is
stored in localStorage, so it also works offline. `/dashboard` and `/favorites` are protected routes;
adding, editing, borrowing and deleting books require login.

## PWA (Task 7)

| Requirement | Where |
|---|---|
| Manifest (name, short_name, start_url, scope, `display: standalone`, theme/background colors) | `public/manifest.json`, linked in `index.html` |
| Icons 192×192, 512×512 (+ maskable) | `public/icons/` |
| Install button (`beforeinstallprompt`) | `src/pwa/pwa.js`, header |
| Service worker (hand-written, no Workbox): `install`, `activate`, `fetch` | `src/sw/service-worker.js` |
| Precache: built JS/CSS, icons, offline page | list injected at build time by the plugin in `vite.config.js` |
| Versioned caches, old caches deleted in `activate` | `mini-library-shell-<build hash>`, `mini-library-pages-<build hash>` |
| Update: "New version available → Update now" | `registration.waiting` → `SKIP_WAITING` → `controllerchange` → reload |
| No manual storage clearing | `sw.js` is served with `no-cache`, `updateViaCache: "none"`, hashed assets, network-first HTML |

### Caching strategies

| Requests | Strategy | Cache | Limits |
|---|---|---|---|
| App shell (JS, CSS, icons, offline page) | precache | `mini-library-shell-<version>` | replaced on every deploy |
| Pages (navigations) | network-first → visited page → `/offline` | `mini-library-pages-<version>` | 30 entries |
| Images, covers, fonts | **cache-first** | `mini-library-static-v1` | 80 entries, 30 days |
| Open Library list & details API | **network-first** (4 s timeout) | `mini-library-api-v1` | 60 entries, 7 days |

- When an answer comes from the cache the service worker adds `x-sw-cache: hit`, and the page shows
  "You are viewing **saved data** from …".
- Not cached: non-GET requests, requests with an `Authorization` header or `credentials: "include"`,
  URLs like `/auth`, `/login`, `/token`, responses with `Cache-Control: private/no-store` or `Set-Cookie`.
  User data from the library stays in `localStorage` and is never put into the shared caches.
- Failed requests never crash the app: the SW returns a JSON 503 and the UI shows an offline/error state.

### Offline
- `/offline` (`public/offline.html`) is precached and works without network: message, status,
  **Retry connection** (a real request, not only `navigator.onLine`) and auto-retry on the `online` event.
- A navigation that cannot be completed offline (not visited before) opens the offline page.
- Visited pages, the library and previously loaded Open Library data still work offline.
- Online / Offline indicator in the header + an offline banner with "Retry connection".

## Mobile
Works from 320px wide, portrait and landscape: hamburger menu, one-column layout, tables turn into cards,
44–48px touch targets, 16px inputs (no iOS zoom), safe-area insets, no horizontal scrolling.

## Run locally

```bash
npm install
npm run dev
```

The service worker is only registered in the production build:

```bash
npm run build
npm run preview
```

Then open DevTools → Application → Service Workers / Cache Storage, and Network → Offline.

## Deploy
Vercel (`vercel.json` adds SPA rewrites, `/offline` → `/offline.html`, and cache headers for `sw.js`).
