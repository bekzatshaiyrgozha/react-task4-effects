import { createAsyncThunk, createEntityAdapter, createSlice } from "@reduxjs/toolkit";
import * as booksApi from "../../api/books";

// One normalized copy of every book (entities). Lists only keep ids,
// so the same book is never stored twice.
export const booksAdapter = createEntityAdapter();

export const DEFAULT_LIST_PARAMS = { search: "", sort: "name", status: "all", page: 1, limit: 5 };
export const ALL_BOOKS_PARAMS = { search: "", sort: "name", status: "all", page: 1, limit: 1000 };

// Every combination of search/sort/filter/page is a separate cached list.
export function listKey(params) {
  const p = { ...DEFAULT_LIST_PARAMS, ...params };
  return [p.search.trim().toLowerCase(), p.sort, p.status, p.page, p.limit].join("|");
}

const LIST_MAX_AGE_MS = 60 * 1000;

/* ------------------------------------------------------------------ */
/* Thunks                                                              */
/* ------------------------------------------------------------------ */

// 1. List fetching (search, filter, sort, pagination)
export const fetchBooks = createAsyncThunk(
  "books/fetchList",
  async (params) => booksApi.fetchBooksList({ ...DEFAULT_LIST_PARAMS, ...params }),
  {
    // Avoid unnecessary requests: skip if the same list is loading or fresh.
    condition: (params, { getState }) => {
      const list = getState().books.lists[listKey(params)];
      if (!list) return true;
      if (list.status === "loading") return false;
      if (params.force) return true; // "Reload" / "Try again"
      if (list.status === "succeeded" && !list.stale && Date.now() - list.fetchedAt < LIST_MAX_AGE_MS) {
        return false;
      }
      return true;
    },
  },
);

// 2. Details fetching
export const fetchBookById = createAsyncThunk("books/fetchById", async ({ id }) => booksApi.fetchBook(id), {
  condition: ({ id, force }, { getState }) => {
    const { details } = getState().books;
    if (force) return true;
    if (details.id === id && (details.status === "loading" || details.status === "succeeded")) return false;
    return true;
  },
});

// 3. Mutations / business operations.
// successMessage / errorMessage are used by the notifications slice.
export const createBook = createAsyncThunk("books/create", async ({ book }) => booksApi.createBook(book));

export const updateBook = createAsyncThunk("books/update", async ({ id, changes }) =>
  booksApi.updateBook(id, changes),
);

export const deleteBook = createAsyncThunk("books/delete", async ({ id }) => {
  await booksApi.deleteBook(id);
  return id;
});

/* ------------------------------------------------------------------ */
/* Slice                                                               */
/* ------------------------------------------------------------------ */

const initialState = booksAdapter.getInitialState({
  lists: {}, // key -> { ids, total, totalPages, status, error, requestId, stale, fetchedAt }
  details: { id: null, status: "idle", error: null, requestId: null },
  busyIds: [], // books with a mutation in progress (blocks conflicting actions)
});

function markListsStale(state) {
  Object.values(state.lists).forEach((list) => {
    list.stale = true;
  });
}

function removeBusy(state, id) {
  state.busyIds = state.busyIds.filter((busyId) => busyId !== id);
}

const booksSlice = createSlice({
  name: "books",
  initialState,
  reducers: {
    invalidateBooks(state) {
      markListsStale(state);
    },
  },
  extraReducers: (builder) => {
    builder
      // ----- list -----
      .addCase(fetchBooks.pending, (state, action) => {
        const key = listKey(action.meta.arg);
        const old = state.lists[key];
        state.lists[key] = {
          ids: old?.ids ?? [],
          total: old?.total ?? 0,
          totalPages: old?.totalPages ?? 1,
          status: "loading",
          error: null,
          requestId: action.meta.requestId,
          stale: false,
          fetchedAt: old?.fetchedAt ?? 0,
        };
      })
      .addCase(fetchBooks.fulfilled, (state, action) => {
        const list = state.lists[listKey(action.meta.arg)];
        if (!list || list.requestId !== action.meta.requestId) return; // stale request
        booksAdapter.upsertMany(state, action.payload.data);
        list.ids = action.payload.data.map((book) => book.id);
        list.total = action.payload.total;
        list.totalPages = action.payload.totalPages;
        list.status = "succeeded";
        list.fetchedAt = Date.now();
      })
      .addCase(fetchBooks.rejected, (state, action) => {
        const list = state.lists[listKey(action.meta.arg)];
        if (!list || list.requestId !== action.meta.requestId) return;
        list.status = "failed";
        list.error = action.error.message;
      })

      // ----- details -----
      .addCase(fetchBookById.pending, (state, action) => {
        state.details = { id: action.meta.arg.id, status: "loading", error: null, requestId: action.meta.requestId };
      })
      .addCase(fetchBookById.fulfilled, (state, action) => {
        if (state.details.requestId !== action.meta.requestId) return; // user opened another book
        booksAdapter.upsertOne(state, action.payload);
        state.details.status = "succeeded";
      })
      .addCase(fetchBookById.rejected, (state, action) => {
        if (state.details.requestId !== action.meta.requestId) return;
        state.details.status = "failed";
        state.details.error = action.error.message;
      })

      // ----- mutations: refresh affected data afterwards -----
      .addCase(createBook.fulfilled, (state, action) => {
        booksAdapter.upsertOne(state, action.payload);
        markListsStale(state);
      })
      .addCase(updateBook.pending, (state, action) => {
        state.busyIds.push(action.meta.arg.id);
      })
      .addCase(updateBook.fulfilled, (state, action) => {
        booksAdapter.upsertOne(state, action.payload);
        removeBusy(state, action.meta.arg.id);
        markListsStale(state); // sorting / filters may change
      })
      .addCase(updateBook.rejected, (state, action) => {
        removeBusy(state, action.meta.arg.id);
      })
      .addCase(deleteBook.pending, (state, action) => {
        state.busyIds.push(action.meta.arg.id);
      })
      .addCase(deleteBook.fulfilled, (state, action) => {
        booksAdapter.removeOne(state, action.payload);
        removeBusy(state, action.payload);
        if (state.details.id === action.payload) {
          state.details = initialState.details;
        }
        markListsStale(state);
      })
      .addCase(deleteBook.rejected, (state, action) => {
        removeBusy(state, action.meta.arg.id);
      });
  },
});

export const { invalidateBooks } = booksSlice.actions;
export default booksSlice.reducer;
