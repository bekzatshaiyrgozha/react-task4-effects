import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { getAuthor, getWork, searchWorks as searchWorksApi } from "../../api/openLibrary";

export const PAGE_SIZE = 12;
const SEARCH_MAX_AGE_MS = 5 * 60 * 1000;

export function searchKey({ query, page = 1, sort = "relevance" }) {
  return [query.trim().toLowerCase(), page, sort].join("|");
}

// errors keep the "offline" flag, so the UI can show the offline state
function toRejectValue(error) {
  return { message: error.message, offline: Boolean(error.offline), status: error.status ?? 0 };
}

// List fetching (public API)
export const searchWorks = createAsyncThunk(
  "discover/search",
  async ({ query, page = 1, sort = "relevance" }, { rejectWithValue }) => {
    try {
      return await searchWorksApi({ query, page, sort, limit: PAGE_SIZE });
    } catch (error) {
      return rejectWithValue(toRejectValue(error));
    }
  },
  {
    // same search already loaded recently -> no new request
    condition: (arg, { getState }) => {
      const search = getState().discover.searches[searchKey(arg)];
      if (!search) return true;
      if (search.status === "loading") return false;
      if (arg.force) return true;
      return !(search.status === "succeeded" && Date.now() - search.fetchedAt < SEARCH_MAX_AGE_MS);
    },
  },
);

// Details fetching (work + its authors)
export const fetchWorkDetails = createAsyncThunk(
  "discover/fetchWork",
  async ({ id }, { rejectWithValue }) => {
    try {
      const work = await getWork(id);
      const authorResults = await Promise.allSettled(work.data.authorKeys.map((key) => getAuthor(key)));
      const authors = authorResults.filter((r) => r.status === "fulfilled").map((r) => r.value.data.name);
      const fromCache = work.fromCache || authorResults.some((r) => r.status === "fulfilled" && r.value.fromCache);
      return { work: work.data, authors, fromCache, cachedAt: work.cachedAt };
    } catch (error) {
      return rejectWithValue(toRejectValue(error));
    }
  },
  {
    condition: ({ id, force }, { getState }) => {
      const details = getState().discover.details[id];
      if (!details || force) return details?.status !== "loading";
      return details.status === "failed";
    },
  },
);

const discoverSlice = createSlice({
  name: "discover",
  initialState: {
    works: {}, // id -> work (one copy, shared by searches and details)
    searches: {}, // key -> { ids, total, totalPages, status, error, fromCache, cachedAt, fetchedAt, requestId }
    details: {}, // id -> { status, error, authors, fromCache, cachedAt, requestId }
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(searchWorks.pending, (state, action) => {
        const key = searchKey(action.meta.arg);
        const old = state.searches[key];
        state.searches[key] = {
          ids: old?.ids ?? [],
          total: old?.total ?? 0,
          totalPages: old?.totalPages ?? 1,
          fromCache: false,
          cachedAt: null,
          fetchedAt: old?.fetchedAt ?? 0,
          status: "loading",
          error: null,
          requestId: action.meta.requestId,
        };
      })
      .addCase(searchWorks.fulfilled, (state, action) => {
        const search = state.searches[searchKey(action.meta.arg)];
        if (!search || search.requestId !== action.meta.requestId) return; // stale request
        const { works, total, totalPages } = action.payload.data;
        works.forEach((work) => {
          state.works[work.id] = { ...state.works[work.id], ...work };
        });
        Object.assign(search, {
          ids: works.map((work) => work.id),
          total,
          totalPages,
          status: "succeeded",
          fromCache: action.payload.fromCache,
          cachedAt: action.payload.cachedAt,
          fetchedAt: Date.now(),
        });
      })
      .addCase(searchWorks.rejected, (state, action) => {
        const search = state.searches[searchKey(action.meta.arg)];
        if (!search || search.requestId !== action.meta.requestId) return;
        search.status = "failed";
        search.error = action.payload ?? { message: action.error.message, offline: false };
      })

      .addCase(fetchWorkDetails.pending, (state, action) => {
        state.details[action.meta.arg.id] = {
          status: "loading",
          error: null,
          authors: [],
          fromCache: false,
          cachedAt: null,
          requestId: action.meta.requestId,
        };
      })
      .addCase(fetchWorkDetails.fulfilled, (state, action) => {
        const { id } = action.meta.arg;
        const details = state.details[id];
        if (!details || details.requestId !== action.meta.requestId) return;
        const { work, authors, fromCache, cachedAt } = action.payload;
        state.works[id] = { ...state.works[id], ...work, authors: authors.length ? authors : state.works[id]?.authors ?? [] };
        Object.assign(details, { status: "succeeded", authors, fromCache, cachedAt });
      })
      .addCase(fetchWorkDetails.rejected, (state, action) => {
        const details = state.details[action.meta.arg.id];
        if (!details || details.requestId !== action.meta.requestId) return;
        details.status = "failed";
        details.error = action.payload ?? { message: action.error.message, offline: false };
      });
  },
});

export default discoverSlice.reducer;
