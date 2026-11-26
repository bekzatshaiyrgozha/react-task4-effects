import { Link } from "react-router";
import { useFavorites } from "../hooks/useFavorites";
import BookCover from "../components/BookCover";

function FavoritesPage() {
  const { favorites, remove } = useFavorites();

  return (
    <>
      <div className="page-head">
        <div>
          <h1>My favorites</h1>
          <p className="subtitle">Books you starred in Discover. Saved for your account on this device.</p>
        </div>
      </div>

      <section className="panel">
        {favorites.length === 0 ? (
          <div className="state">
            <p className="state-title">No favorites yet</p>
            <p>Open Discover and press ☆ on a book you like.</p>
            <Link className="btn btn-primary" to="/discover">
              Discover books
            </Link>
          </div>
        ) : (
          <ul className="card-grid">
            {favorites.map((work) => (
              <li key={work.id} className="work-item">
                <Link className="work-card" to={`/discover/${work.id}`}>
                  <BookCover coverId={work.coverId} title={work.title} />
                  <span className="work-card-body">
                    <span className="work-card-title">{work.title}</span>
                    <span className="work-card-meta">{work.authors.join(", ") || "Unknown author"}</span>
                    {work.year && <span className="work-card-meta">First published {work.year}</span>}
                  </span>
                </Link>
                <button
                  type="button"
                  className="btn fav-btn fav-btn-compact fav-on"
                  aria-label={`Remove ${work.title} from favorites`}
                  onClick={() => remove(work.id)}
                >
                  ★
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export default FavoritesPage;
