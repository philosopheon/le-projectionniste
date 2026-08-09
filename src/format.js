import { formatRomanianDate, yearFromIso } from "./lib/dates.js";

const GOLD = 0xc8a45d;

function truncate(text, maxLength) {
  if (!text || text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1).trimEnd()}…`;
}

function rating(value, suffix = "") {
  return value ? `${value}${suffix}` : "Încă neevaluat";
}

export function buildHeader({ startDate, endDate }) {
  return [
    "## 🎞️ Premierele internaționale ale săptămânii",
    `**${formatRomanianDate(startDate)} — ${formatRomanianDate(endDate)}**`,
    "Selecție realizată de **Le Projectionniste** pentru societatea de film **Le Cinephiles**.",
    "Date cinematografice: **TMDb** • Scoruri: **OMDb**"
  ].join("\n");
}

export function buildMovieEmbed(movie, ratings, { updatedAt = new Date() } = {}) {
  const year = yearFromIso(movie.releaseDate);
  const links = [
    movie.trailerUrl ? `[Trailer](${movie.trailerUrl})` : null,
    movie.imdbId ? `[IMDb](https://www.imdb.com/title/${movie.imdbId}/)` : null,
    `[TMDb](${movie.tmdbUrl})`
  ].filter(Boolean).join(" • ");

  const fields = [
    { name: "🗓️ Lansare internațională", value: formatRomanianDate(movie.releaseDate), inline: true },
    { name: "⏱️ Durată", value: movie.runtime ? `${movie.runtime} min` : "Neanunțată", inline: true },
    { name: "🎭 Genuri", value: movie.genres?.length ? movie.genres.join(", ") : "Neanunțate", inline: false },
    {
      name: "⭐ IMDb",
      value: ratings.imdb ? `${ratings.imdb}/10${ratings.imdbVotes ? ` · ${ratings.imdbVotes} voturi` : ""}` : "Încă neevaluat",
      inline: true
    },
    { name: "🍅 Rotten Tomatoes", value: rating(ratings.rottenTomatoes), inline: true }
  ];

  if (movie.originalTitle && movie.originalTitle !== movie.title) {
    fields.push({ name: "🎞️ Titlu original", value: truncate(movie.originalTitle, 256), inline: false });
  }

  return {
    color: GOLD,
    title: truncate(`🎬 ${movie.title}${year ? ` (${year})` : ""}`, 256),
    url: movie.imdbId ? `https://www.imdb.com/title/${movie.imdbId}/` : movie.tmdbUrl,
    description: `${truncate(movie.overview, 900)}\n\n${links}`,
    fields,
    ...(movie.posterUrl ? { thumbnail: { url: movie.posterUrl } } : {}),
    footer: {
      text: `Le Cinephiles • TMDb + OMDb • Scoruri verificate ${new Intl.DateTimeFormat("ro-RO", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Europe/Bucharest"
      }).format(updatedAt)}`
    },
    timestamp: updatedAt.toISOString()
  };
}
