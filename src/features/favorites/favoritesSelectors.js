import { createSelector } from "@reduxjs/toolkit";

const EMPTY = {};

const selectFavoritesMap = (state, username) => (username && state.favorites.byUser[username]) || EMPTY;

export const selectIsFavorite = (state, username, id) => Boolean(selectFavoritesMap(state, username)[id]);

// Memoized: favorites of one user, newest first
export const selectFavoritesForUser = createSelector([selectFavoritesMap], (map) =>
  Object.values(map).sort((a, b) => b.addedAt - a.addedAt),
);

export const selectFavoritesCount = (state, username) => selectFavoritesForUser(state, username).length;
