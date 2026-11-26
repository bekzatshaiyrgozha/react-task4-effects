import { createSlice } from "@reduxjs/toolkit";

// Personalized feature: every logged-in user has their own favorite books.
// Saved in localStorage (private, never in the service-worker caches).
export const FAVORITES_STORAGE_KEY = "mini-library-favorites";

function loadFavorites() {
  try {
    const parsed = JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

const favoritesSlice = createSlice({
  name: "favorites",
  initialState: { byUser: loadFavorites() }, // username -> { workId: { id, title, authors, coverId, year, addedAt } }
  reducers: {
    toggleFavorite: {
      reducer(state, action) {
        const { username, work, addedAt } = action.payload;
        const list = (state.byUser[username] ??= {});
        if (list[work.id]) {
          delete list[work.id];
        } else {
          list[work.id] = {
            id: work.id,
            title: work.title,
            authors: work.authors ?? [],
            coverId: work.coverId ?? null,
            year: work.year ?? null,
            addedAt,
          };
        }
      },
      prepare: ({ username, work }) => ({ payload: { username, work, addedAt: Date.now() } }),
    },
    removeFavorite(state, action) {
      const { username, id } = action.payload;
      delete state.byUser[username]?.[id];
    },
    clearFavorites(state, action) {
      delete state.byUser[action.payload.username];
    },
  },
});

export const { toggleFavorite, removeFavorite, clearFavorites } = favoritesSlice.actions;
export default favoritesSlice.reducer;
