import { useCallback } from "react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { useAuth } from "../auth/AuthContext";
import { removeFavorite, toggleFavorite } from "../features/favorites/favoritesSlice";
import { selectFavoritesForUser, selectIsFavorite } from "../features/favorites/favoritesSelectors";

export function useFavorites() {
  const { user } = useAuth();
  const dispatch = useAppDispatch();
  const username = user?.username ?? null;
  const favorites = useAppSelector((state) => selectFavoritesForUser(state, username));

  const toggle = useCallback(
    (work) => {
      if (username) dispatch(toggleFavorite({ username, work }));
    },
    [dispatch, username],
  );

  const remove = useCallback((id) => username && dispatch(removeFavorite({ username, id })), [dispatch, username]);

  return { username, favorites, toggle, remove };
}

export function useIsFavorite(id) {
  const { user } = useAuth();
  return useAppSelector((state) => selectIsFavorite(state, user?.username, id));
}
