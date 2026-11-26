import { configureStore } from "@reduxjs/toolkit";
import booksReducer from "../features/books/booksSlice";
import discoverReducer from "../features/discover/discoverSlice";
import favoritesReducer, { FAVORITES_STORAGE_KEY } from "../features/favorites/favoritesSlice";
import appReducer from "../features/app/appSlice";
import notificationsReducer from "../features/notifications/notificationsSlice";

export const store = configureStore({
  reducer: {
    books: booksReducer, // library: lists, details, mutations (fake API)
    discover: discoverReducer, // Open Library search + details (public API)
    favorites: favoritesReducer, // per-user favorites
    app: appReducer, // online / PWA update / install
    notifications: notificationsReducer, // toasts
  },
});

// persist only the favorites slice
let lastFavorites = store.getState().favorites.byUser;
store.subscribe(() => {
  const favorites = store.getState().favorites.byUser;
  if (favorites === lastFavorites) return;
  lastFavorites = favorites;
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
  } catch {
    // storage full or blocked: favorites stay in memory
  }
});
