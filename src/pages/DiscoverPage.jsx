import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useWorkSearch } from "../hooks/useDiscover";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { useAuth } from "../auth/AuthContext";
import BookCover from "../components/BookCover";
import CachedNotice from "../components/CachedNotice";
import FavoriteButton from "../components/FavoriteButton";
import { checkConnection } from "../pwa/pwa";

const SUGGESTIONS = ["Abai", "Tolkien", "Dostoevsky", "JavaScript", "History of Kazakhstan", "Harry Potter"];
const DEFAULT_QUERY = "Tolkien";
const SORTS = ["relevance", "new", "old"];

function DiscoverPage() {
  const { isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get("q")?.trim() || DEFAULT_QUERY;
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const sort = SORTS.includes(searchParams.get("sort")) ? searchParams.get("sort") : "relevance";

  // temporary UI state: the text in the input
  const [input, setInput] = useState(query);
  const debouncedInput = useDebouncedValue(input, 600);

  const { search, works, retry } = useWorkSearch(query, page, sort);

  function goTo(changes, { replace = false } = {}) {
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current);
        Object.entries(changes).forEach(([key, value]) => {
          if (value === null || value === "" || (key === "page" && value === 1) || (key === "sort" && value === "relevance")) {
            params.delete(key);
          } else {
            params.set(key, String(value));
          }
        });
        return params;
      },
      { replace },
    );
    if (!replace) window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // keep the input in sync when the user goes back/forward in history
  useEffect(() => {
    setInput((current) => (current.trim().toLowerCase() === query.toLowerCase() ? current : query));
  }, [query]);

  // debounced search while typing (at least 3 letters)
  useEffect(() => {
    const value = debouncedInput.trim();
    if (value.length >= 3 && value.toLowerCase() !== query.toLowerCase()) {
      goTo({ q: value, page: 1 }, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedInput]);

  function handleSubmit(e) {
    e.preventDefault();
    const value = input.trim();
    if (value) goTo({ q: value, page: 1 });
  }

  async function handleRetry() {
    await checkConnection();
    retry();
  }

  const status = search.status === "idle" ? "loading" : search.status;
  const totalPages = Math.min(search.totalPages, 50);
  const showList = works.length > 0 && (status === "succeeded" || status === "loading");

  let content;
  if (status === "loading" && works.length === 0) {
    content = (
      <div className="card-grid" aria-busy="true" aria-label="Loading books">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="work-card skeleton" />
        ))}
      </div>
    );
  } else if (status === "failed") {
    const offline = search.error?.offline;
    content = (
      <div className={`state ${offline ? "" : "state-error"}`}>
        <p className="state-title">{offline ? "📡 You are offline" : "Could not load books"}</p>
        <p>
          {offline
            ? `Results for "${query}" were not saved on this device yet. Try a search you made before, or reconnect.`
            : search.error?.message}
        </p>
        <button className="btn btn-primary" onClick={handleRetry}>
          Retry connection
        </button>
      </div>
    );
  } else if (status === "succeeded" && works.length === 0) {
    content = <div className="state">Nothing found for &quot;{query}&quot;. Try another search.</div>;
  } else if (showList) {
    content = (
      <ul className={"card-grid" + (status === "loading" ? " is-refreshing" : "")}>
        {works.map((work) => (
          <li key={work.id} className="work-item">
            <Link className="work-card" to={`/discover/${work.id}`}>
              <BookCover coverId={work.coverId} title={work.title} />
              <span className="work-card-body">
                <span className="work-card-title">{work.title}</span>
                <span className="work-card-meta">{work.authors?.join(", ") || "Unknown author"}</span>
                <span className="work-card-meta">
                  {work.year ? `First published ${work.year}` : "Year unknown"}
                  {work.editions ? ` · ${work.editions} editions` : ""}
                </span>
              </span>
            </Link>
            {isAuthenticated && <FavoriteButton work={work} compact />}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Discover books</h1>
          <p className="subtitle">Search millions of books from the public Open Library API.</p>
        </div>
      </div>

      <section className="panel">
        <form className="search-form" onSubmit={handleSubmit} role="search">
          <label className="visually-hidden" htmlFor="discover-search">
            Search books
          </label>
          <input
            id="discover-search"
            type="search"
            placeholder="Title, author or subject..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            enterKeyHint="search"
          />
          <select aria-label="Sort results" value={sort} onChange={(e) => goTo({ sort: e.target.value, page: 1 })}>
            <option value="relevance">Most relevant</option>
            <option value="new">Newest</option>
            <option value="old">Oldest</option>
          </select>
          <button className="btn btn-primary" type="submit" disabled={!input.trim()}>
            Search
          </button>
        </form>

        <div className="chips" aria-label="Suggestions">
          {SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              className={"chip" + (suggestion.toLowerCase() === query.toLowerCase() ? " chip-active" : "")}
              onClick={() => goTo({ q: suggestion, page: 1 })}
            >
              {suggestion}
            </button>
          ))}
        </div>

        {status === "succeeded" && search.fromCache && <CachedNotice cachedAt={search.cachedAt} />}

        {status === "succeeded" && (
          <p className="results-count">
            {search.total.toLocaleString()} results for <strong>&quot;{query}&quot;</strong>
          </p>
        )}

        {content}

        {status === "succeeded" && totalPages > 1 && (
          <div className="pagination">
            <button className="btn" disabled={page <= 1} onClick={() => goTo({ page: page - 1 })}>
              ← Prev
            </button>
            <span>
              Page {page} of {totalPages}
            </span>
            <button className="btn" disabled={page >= totalPages} onClick={() => goTo({ page: page + 1 })}>
              Next →
            </button>
          </div>
        )}
      </section>
    </>
  );
}

export default DiscoverPage;
