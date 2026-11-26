import { createSelector } from "@reduxjs/toolkit";
import { ALL_BOOKS_PARAMS, booksAdapter, listKey } from "./booksSlice";

const EMPTY_LIST = { ids: [], total: 0, totalPages: 1, status: "idle", error: null, stale: false };

export const {
  selectById: selectBookById,
  selectEntities: selectBookEntities,
} = booksAdapter.getSelectors((state) => state.books);

// Reusable selector: the cached list for a combination of params.
export const selectBooksList = (state, params) => state.books.lists[listKey(params)] ?? EMPTY_LIST;

export const selectBookDetailsState = (state) => state.books.details;

export const selectIsBookBusy = (state, id) => state.books.busyIds.includes(id);

// Memoized: ids of a list -> book objects. Recomputed only when the ids or entities change.
export const selectBooksForList = createSelector(
  [selectBookEntities, (state, params) => selectBooksList(state, params).ids],
  (entities, ids) => ids.map((id) => entities[id]).filter(Boolean),
);

// Memoized: statistics for the dashboard (all books).
export const selectLibraryStats = createSelector(
  [(state) => selectBooksForList(state, ALL_BOOKS_PARAMS)],
  (books) => {
    const borrowedBooks = books.filter((book) => book.status === "borrowed");
    const genreMap = {};

    books.forEach((book) => {
      const genre = book.genre || "No genre";
      genreMap[genre] = genreMap[genre] || { total: 0, borrowed: 0 };
      genreMap[genre].total += 1;
      if (book.status === "borrowed") genreMap[genre].borrowed += 1;
    });

    return {
      total: books.length,
      borrowed: borrowedBooks.length,
      available: books.length - borrowedBooks.length,
      genres: Object.entries(genreMap).sort((a, b) => b[1].total - a[1].total),
      borrowedBooks,
    };
  },
);
