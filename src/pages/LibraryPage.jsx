import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { useAuth } from "../auth/AuthContext";
import { createBook, deleteBook, updateBook } from "../features/books/booksSlice";
import { useBookDetails, useBooksList } from "../hooks/useBooks";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { API_CONFIG } from "../api/settings";
import BookList from "../components/BookList";
import BookDetails from "../components/BookDetails";
import BookForm from "../components/BookForm";

const PAGE_SIZE = 5;
const SORTS = ["name", "name-desc", "year", "year-desc"];
const STATUSES = ["all", "available", "borrowed"];

function LibraryPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  // ----- everything that defines the list lives in the URL -----
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get("q") ?? "";
  const sort = SORTS.includes(searchParams.get("sort")) ? searchParams.get("sort") : "name";
  const status = STATUSES.includes(searchParams.get("status")) ? searchParams.get("status") : "all";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const bookParam = Number(searchParams.get("book"));
  const selectedId = Number.isInteger(bookParam) && bookParam > 0 ? bookParam : null;

  // ----- temporary UI state stays local -----
  const [searchInput, setSearchInput] = useState(search);
  const [form, setForm] = useState(null); // null | { mode: "create" } | { mode: "edit", book }
  const [saving, setSaving] = useState(false);
  const debouncedSearch = useDebouncedValue(searchInput, 400);

  const { books, list, reload } = useBooksList({ search, sort, status, page, limit: PAGE_SIZE });
  const details = useBookDetails(selectedId);
  const busyIds = useAppSelector((state) => state.books.busyIds);

  function updateParams(changes, options = {}) {
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current);
        Object.entries(changes).forEach(([key, value]) => {
          const isDefault =
            value === null ||
            value === "" ||
            (key === "page" && value === 1) ||
            (key === "sort" && value === "name") ||
            (key === "status" && value === "all");
          if (isDefault) params.delete(key);
          else params.set(key, String(value));
        });
        return params;
      },
      { replace: options.replace ?? false },
    );
  }

  // debounced search -> URL (first page)
  useEffect(() => {
    if (debouncedSearch.trim() === search.trim()) return;
    updateParams({ q: debouncedSearch.trim(), page: 1 }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  // back / forward in history -> update the input
  useEffect(() => {
    setSearchInput((current) => (current.trim() === search.trim() ? current : search));
  }, [search]);

  // e.g. the last book on the last page was deleted
  useEffect(() => {
    if (list.status === "succeeded" && list.totalPages > 0 && page > list.totalPages) {
      updateParams({ page: list.totalPages }, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.status, list.totalPages, page]);

  function handleSelect(id) {
    updateParams({ book: id }, { replace: true });
    // on phones the details panel is under the list -> scroll to it
    if (window.matchMedia("(max-width: 760px)").matches) {
      requestAnimationFrame(() => {
        document.getElementById("book-details")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  // CRUD needs a logged-in user
  function requireLogin() {
    if (isAuthenticated) return true;
    const redirect = encodeURIComponent(window.location.pathname + window.location.search);
    navigate(`/login?redirect=${redirect}`);
    return false;
  }

  function handleToggleStatus() {
    if (!requireLogin()) return;
    const book = details.book;
    if (!book || busyIds.includes(book.id)) return;
    const newStatus = book.status === "borrowed" ? "available" : "borrowed";

    dispatch(
      updateBook({
        id: book.id,
        changes: { status: newStatus },
        successMessage: `"${book.name}" is now ${newStatus}`,
        errorMessage: `"${book.name}" was not updated`,
      }),
    );
  }

  async function handleDelete() {
    if (!requireLogin()) return;
    const book = details.book;
    if (!book || busyIds.includes(book.id)) return;
    if (!window.confirm(`Delete "${book.name}"?`)) return;

    const result = await dispatch(
      deleteBook({
        id: book.id,
        successMessage: `"${book.name}" was deleted`,
        errorMessage: `"${book.name}" was not deleted`,
      }),
    );
    if (deleteBook.fulfilled.match(result)) {
      setSearchParams(
        (current) => {
          const params = new URLSearchParams(current);
          if (Number(params.get("book")) === book.id) params.delete("book");
          return params;
        },
        { replace: true },
      );
    }
  }

  async function handleSave(values) {
    setSaving(true);

    if (form.mode === "create") {
      const result = await dispatch(
        createBook({ book: values, successMessage: `"${values.name}" was added`, errorMessage: "Book was not saved" }),
      );
      setSaving(false);
      if (createBook.fulfilled.match(result)) {
        setForm(null);
        updateParams({ book: result.payload.id }, { replace: true });
      }
      return;
    }

    const result = await dispatch(
      updateBook({
        id: form.book.id,
        changes: values,
        successMessage: `"${values.name}" was updated`,
        errorMessage: "Changes were not saved",
      }),
    );
    setSaving(false);
    if (updateBook.fulfilled.match(result)) setForm(null);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>My library</h1>
          <p className="subtitle">Your books are stored on this device and work offline.</p>
        </div>
        <button className="btn btn-primary" onClick={() => requireLogin() && setForm({ mode: "create" })}>
          + Add book
        </button>
      </div>

      <div className="layout">
        <BookList
          books={books}
          status={list.status === "idle" ? "loading" : list.status === "succeeded" ? "success" : list.status === "failed" ? "error" : "loading"}
          error={list.error}
          total={list.total}
          page={page}
          totalPages={list.totalPages}
          search={searchInput}
          sort={sort}
          statusFilter={status}
          selectedId={selectedId}
          busyIds={busyIds}
          onSearchChange={setSearchInput}
          onSortChange={(value) => updateParams({ sort: value, page: 1 })}
          onStatusFilterChange={(value) => updateParams({ status: value, page: 1 })}
          onPageChange={(value) => updateParams({ page: value })}
          onReload={reload}
          onSelect={handleSelect}
        />

        <BookDetails
          status={details.status === "succeeded" ? "success" : details.status === "failed" ? "error" : details.status}
          book={details.book}
          error={details.error}
          isBusy={details.book !== null && busyIds.includes(details.book.id)}
          canEdit={isAuthenticated}
          onRetry={details.retry}
          onToggleStatus={handleToggleStatus}
          onEdit={() => requireLogin() && setForm({ mode: "edit", book: details.book })}
          onDelete={handleDelete}
        />
      </div>

      <p className="page-note">
        Fake API: delay {API_CONFIG.minDelay}–{API_CONFIG.maxDelay} ms, error chance {API_CONFIG.errorChance * 100}%
      </p>

      {form && (
        <BookForm
          key={form.mode === "edit" ? form.book.id : "new"}
          mode={form.mode}
          book={form.book}
          saving={saving}
          onSave={handleSave}
          onCancel={() => setForm(null)}
        />
      )}
    </>
  );
}

export default LibraryPage;
