import { useCallback, useEffect } from "react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { fetchWorkDetails, searchWorks } from "../features/discover/discoverSlice";
import {
  selectSearch,
  selectSearchResults,
  selectWorkById,
  selectWorkDetailsState,
} from "../features/discover/discoverSelectors";

export function useWorkSearch(query, page, sort) {
  const dispatch = useAppDispatch();
  const params = { query, page, sort };
  const search = useAppSelector((state) => selectSearch(state, params));
  const works = useAppSelector((state) => selectSearchResults(state, params));

  useEffect(() => {
    if (query) dispatch(searchWorks({ query, page, sort }));
  }, [dispatch, query, page, sort]);

  const retry = useCallback(() => dispatch(searchWorks({ query, page, sort, force: true })), [dispatch, query, page, sort]);

  return { search, works, retry };
}

export function useWorkDetails(id) {
  const dispatch = useAppDispatch();
  const details = useAppSelector((state) => selectWorkDetailsState(state, id));
  const work = useAppSelector((state) => selectWorkById(state, id));

  useEffect(() => {
    dispatch(fetchWorkDetails({ id }));
  }, [dispatch, id]);

  const retry = useCallback(() => dispatch(fetchWorkDetails({ id, force: true })), [dispatch, id]);

  const status = details.status === "idle" ? "loading" : details.status;
  return { work, details, status, retry };
}
