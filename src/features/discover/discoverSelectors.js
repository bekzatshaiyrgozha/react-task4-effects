import { createSelector } from "@reduxjs/toolkit";
import { searchKey } from "./discoverSlice";

const EMPTY_SEARCH = { ids: [], total: 0, totalPages: 1, status: "idle", error: null, fromCache: false, cachedAt: null };
const EMPTY_DETAILS = { status: "idle", error: null, authors: [], fromCache: false, cachedAt: null };

export const selectWorks = (state) => state.discover.works;

export const selectSearch = (state, params) => state.discover.searches[searchKey(params)] ?? EMPTY_SEARCH;

export const selectWorkById = (state, id) => state.discover.works[id] ?? null;

export const selectWorkDetailsState = (state, id) => state.discover.details[id] ?? EMPTY_DETAILS;

// Memoized: search ids -> work objects
export const selectSearchResults = createSelector(
  [selectWorks, (state, params) => selectSearch(state, params).ids],
  (works, ids) => ids.map((id) => works[id]).filter(Boolean),
);
