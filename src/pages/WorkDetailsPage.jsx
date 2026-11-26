import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useAppDispatch } from "../app/hooks";
import { useAuth } from "../auth/AuthContext";
import { createBook } from "../features/books/booksSlice";
import { useWorkDetails } from "../hooks/useDiscover";
import FavoriteButton from "../components/FavoriteButton";
import BookCover from "../components/BookCover";
import CachedNotice from "../components/CachedNotice";

function parseYear(text) {
  const match = String(text || "").match(/\d{4}/);
  return match ? Number(match[0]) : null;
}

function WorkDetailsPage() {
  const { workId } = useParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { isAuthenticated } = useAuth();

  const { work, details, status, retry } = useWorkDetails(workId);
  const authors = details.authors.length ? details.authors : work?.authors ?? [];
  const error = details.error;
  const [saveState, setSaveState] = useState("idle"); // temporary UI state: idle | saving | saved | error

  useEffect(() => {
    setSaveState("idle");
  }, [workId]);

  // Navigation cannot be completed offline -> show the offline page.
  useEffect(() => {
    if (status === "failed" && error?.offline) {
      window.location.replace(`/offline?from=${encodeURIComponent(window.location.pathname)}`);
    }
  }, [status, error]);

  async function handleAddToLibrary() {
    if (!isAuthenticated) {
      navigate(`/login?redirect=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    setSaveState("saving");
    const result = await dispatch(
      createBook({
        book: {
          name: work.title,
          author: authors.join(", ") || "Unknown author",
          genre: work.subjects?.[0] || "",
          year: parseYear(work.firstPublished) || work.year || "",
          language: "",
          shelf: "",
          description: (work.description || "").slice(0, 400) || `Added from Open Library (${work.id}).`,
          status: "available",
        },
        successMessage: `"${work.title}" was added to your library`,
        errorMessage: "Could not add the book",
      }),
    );
    if (createBook.fulfilled.match(result)) {
      setSaveState("saved");
      setTimeout(() => navigate(`/?book=${result.payload.id}`), 600);
    } else {
      setSaveState("error");
    }
  }

  if (status === "loading") {
    return (
      <section className="panel">
        <div className="state">
          <span className="spinner" />
          Loading book...
        </div>
      </section>
    );
  }

  if (status === "failed" && error?.offline) return null; // redirecting to /offline

  if (status === "failed" || !work) {
    return (
      <section className="panel">
        <div className="state state-error">
          <p className="state-title">Could not load this book</p>
          <p>{error?.message}</p>
          <div className="actions actions-center">
            <button className="btn btn-primary" onClick={retry}>
              Try again
            </button>
            <Link className="btn" to="/discover">
              Back to search
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      <button type="button" className="back-link" onClick={() => navigate(-1)}>
        ← Back
      </button>

      {details.fromCache && <CachedNotice cachedAt={details.cachedAt} />}

      <article className="panel work-details">
        <BookCover coverId={work.coverId} title={work.title} size="L" className="work-details-cover" />

        <div className="work-details-body">
          <h1>{work.title}</h1>
          <p className="details-author">{authors.length ? authors.join(", ") : "Author info is loading or unknown"}</p>

          <dl className="fields">
            <div>
              <dt>First published</dt>
              <dd>{work.firstPublished || work.year || "—"}</dd>
            </div>
            <div>
              <dt>Open Library ID</dt>
              <dd>{work.id}</dd>
            </div>
          </dl>

          <p className="details-description">{status === "loading" ? "Loading description..." : work.description || "No description in Open Library."}</p>

          {work.subjects?.length > 0 && (
            <>
              <h2 className="section-title">Subjects</h2>
              <ul className="tags">
                {work.subjects.map((subject) => (
                  <li key={subject}>{subject}</li>
                ))}
              </ul>
            </>
          )}

          {work.places?.length > 0 && (
            <>
              <h2 className="section-title">Places</h2>
              <ul className="tags">
                {work.places.map((place) => (
                  <li key={place}>{place}</li>
                ))}
              </ul>
            </>
          )}

          <div className="actions">
            <button
              className="btn btn-primary"
              onClick={handleAddToLibrary}
              disabled={saveState === "saving" || saveState === "saved"}
            >
              {saveState === "saving" ? "Adding..." : saveState === "saved" ? "✓ Added" : "+ Add to my library"}
            </button>
            {isAuthenticated && <FavoriteButton work={{ ...work, authors }} />}
            <a
              className="btn"
              href={`https://openlibrary.org/works/${work.id}`}
              target="_blank"
              rel="noreferrer"
            >
              Open on openlibrary.org ↗
            </a>
          </div>
          {saveState === "error" && <p className="form-error">Could not add the book. Please try again.</p>}
        </div>
      </article>
    </>
  );
}

export default WorkDetailsPage;
