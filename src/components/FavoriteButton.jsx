import { useFavorites, useIsFavorite } from "../hooks/useFavorites";

function FavoriteButton({ work, compact = false }) {
  const { toggle } = useFavorites();
  const isFavorite = useIsFavorite(work.id);
  const label = isFavorite ? "Remove from favorites" : "Add to favorites";

  return (
    <button
      type="button"
      className={`btn fav-btn ${compact ? "fav-btn-compact" : ""} ${isFavorite ? "fav-on" : ""}`}
      aria-pressed={isFavorite}
      aria-label={label}
      title={label}
      onClick={() => toggle(work)}
    >
      {isFavorite ? "★" : "☆"}
      {!compact && <span>{isFavorite ? "In favorites" : "Favorite"}</span>}
    </button>
  );
}

export default FavoriteButton;
