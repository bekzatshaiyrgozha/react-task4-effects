// API service for the library (fake API). Redux thunks call these functions;
// components never call the API directly.
import { createItem, deleteItem, getItem, getItemsList, updateItem } from "./fakeApi";

export function fetchBooksList({ search = "", sort = "name", status = "all", page = 1, limit = 5 }) {
  const query = new URLSearchParams({ page: String(page), limit: String(limit), sort, search: search.trim() });
  if (status !== "all") query.set("status", status);
  return getItemsList("?" + query.toString());
}

export function fetchBook(id) {
  return getItem(id);
}

// createItem from the fake API saves only name and description,
// so right after creating I save the other fields with updateItem.
export async function createBook(book) {
  const created = await createItem({ name: book.name, description: book.description });
  return updateItem(created.id, book);
}

export function updateBook(id, changes) {
  return updateItem(id, changes);
}

export function deleteBook(id) {
  return deleteItem(id);
}
