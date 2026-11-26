import { useCallback, useEffect, useMemo } from "react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { fetchBookById, fetchBooks, listKey } from "../features/books/booksSlice";
import {
  selectBookById,
  selectBookDetailsState,
  selectBooksForList,
  selectBooksList,
} from "../features/books/booksSelectors";

// Loads a list for the given params. Refetches when params change
// or when a mutation marked the list as stale.
export function useBooksList(params) {
  const dispatch = useAppDispatch();
  const key = listKey(params);
  // params object only changes when the key changes
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stableParams = useMemo(() => params, [key]);

  const list = useAppSelector((state) => selectBooksList(state, stableParams));
  const books = useAppSelector((state) => selectBooksForList(state, stableParams));

  useEffect(() => {
    dispatch(fetchBooks(stableParams));
  }, [dispatch, stableParams, list.stale]);

  const reload = useCallback(() => dispatch(fetchBooks({ ...stableParams, force: true })), [dispatch, stableParams]);

  return { books, list, reload };
}

export function useBookDetails(id) {
  const dispatch = useAppDispatch();
  const details = useAppSelector(selectBookDetailsState);
  const book = useAppSelector((state) => (id ? selectBookById(state, id) : null));

  useEffect(() => {
    if (id) dispatch(fetchBookById({ id }));
  }, [dispatch, id]);

  const retry = useCallback(() => dispatch(fetchBookById({ id, force: true })), [dispatch, id]);

  let status = "idle";
  if (id) status = details.id === id ? details.status : "loading";
  if (status === "idle" && id) status = "loading";

  return { book: status === "succeeded" ? book : null, status, error: details.error, retry };
}
