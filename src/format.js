import { formatRomanianDate, yearFromIso } from "./lib/dates.js";

const GOLD = 0xc8a45d;

function truncate(text, maxLength) {
  if (!text || text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1).trimEnd()}…`;
}

function rating(value, suffix = "") {
  return value ? `${value}${suffix}` : "Încă neevaluat";
}

function regionName(region) {
  try {
    return new Intl.DisplayNames(["ro"], { type: "region" }).of(region) ?? region;
  } catch {
    return region;
  }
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
    { name: "🍅 Rotten Tomatoes", value: rating(ratings.rottenTomatoes), inline: true },
    { name: "Ⓜ️ Metacritic", value: rating(ratings.metacritic), inline: true }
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

export function buildSeriesHeader({ startDate, endDate }, { watchRegion = "RO" } = {}) {
  return [
    "## 📺 Noile seriale ale săptămânii",
    `**${formatRomanianDate(startDate)} — ${formatRomanianDate(endDate)}**`,
    `Seriale complet noi disponibile prin abonament în **${regionName(watchRegion)}**.`,
    "Selecție realizată de **Le Projectionniste** pentru societatea de film **Le Cinephiles**.",
    "Date TV: **TMDb** • Disponibilitate: **JustWatch** • Scoruri: **OMDb**"
  ].join("\n");
}

export function buildSeriesEmbed(series, ratings, { updatedAt = new Date() } = {}) {
  const year = yearFromIso(series.firstAirDate);
  const providerLink = series.providers?.link;
  const links = [
    series.trailerUrl ? `[Trailer](${series.trailerUrl})` : null,
    series.imdbId ? `[IMDb](https://www.imdb.com/title/${series.imdbId}/)` : null,
    `[TMDb](${series.tmdbUrl})`,
    providerLink ? `[Unde poate fi urmărit](${providerLink})` : null
  ].filter(Boolean).join(" • ");
  const platforms = series.providers?.subscription?.length
    ? series.providers.subscription.join(", ")
    : "Disponibilitatea nu este încă listată";

  const fields = [
    { name: "🗓️ Premieră", value: formatRomanianDate(series.firstAirDate), inline: true },
    {
      name: `📺 Disponibil în ${regionName(series.watchRegion ?? series.providers?.region ?? "RO")}`,
      value: truncate(platforms, 1024),
      inline: true
    },
    { name: "⏱️ Durată episod", value: series.episodeRuntime ? `${series.episodeRuntime} min` : "Neanunțată", inline: true },
    { name: "🎭 Genuri", value: series.genres?.length ? series.genres.join(", ") : "Neanunțate", inline: false },
    {
      name: "⭐ IMDb",
      value: ratings.imdb ? `${ratings.imdb}/10${ratings.imdbVotes ? ` · ${ratings.imdbVotes} voturi` : ""}` : "Încă neevaluat",
      inline: true
    },
    { name: "🍅 Rotten Tomatoes", value: rating(ratings.rottenTomatoes), inline: true },
    { name: "Ⓜ️ Metacritic", value: rating(ratings.metacritic), inline: true }
  ];

  if (series.networks?.length) {
    fields.push({ name: "📡 Rețea originală", value: truncate(series.networks.join(", "), 1024), inline: false });
  }
  if (series.originalTitle && series.originalTitle !== series.title) {
    fields.push({ name: "📺 Titlu original", value: truncate(series.originalTitle, 256), inline: false });
  }

  return {
    color: GOLD,
    title: truncate(`📺 ${series.title}${year ? ` (${year})` : ""}`, 256),
    url: series.imdbId ? `https://www.imdb.com/title/${series.imdbId}/` : series.tmdbUrl,
    description: `${truncate(series.overview, 900)}\n\n${links}`,
    fields,
    ...(series.posterUrl ? { thumbnail: { url: series.posterUrl } } : {}),
    footer: {
      text: `Le Cinephiles • Platforme: JustWatch via TMDb • Scoruri: OMDb • Verificat ${new Intl.DateTimeFormat("ro-RO", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Europe/Bucharest"
      }).format(updatedAt)}`
    },
    timestamp: updatedAt.toISOString()
  };
}

export function buildReturningSeasonsHeader({ startDate, endDate }, { watchRegion = "RO" } = {}) {
  return [
    "## 🔄 Sezoanele noi ale săptămânii",
    `**${formatRomanianDate(startDate)} — ${formatRomanianDate(endDate)}**`,
    `Sezoane noi ale unor seriale existente, disponibile prin abonament în **${regionName(watchRegion)}**.`,
    "Selecție realizată de **Le Projectionniste** pentru societatea de film **Le Cinephiles**.",
    "Date TV: **TMDb** • Disponibilitate: **JustWatch** • Scorurile afișate prin **OMDb** sunt ale serialului în ansamblu."
  ].join("\n");
}

export function buildReturningSeasonEmbed(season, ratings, { updatedAt = new Date() } = {}) {
  const providerLink = season.providers?.link;
  const links = [
    season.trailerUrl ? `[Trailer](${season.trailerUrl})` : null,
    season.imdbId ? `[IMDb – serial](https://www.imdb.com/title/${season.imdbId}/)` : null,
    `[TMDb – sezon](${season.tmdbUrl})`,
    providerLink ? `[Unde poate fi urmărit](${providerLink})` : null
  ].filter(Boolean).join(" • ");
  const platforms = season.providers?.subscription?.length
    ? season.providers.subscription.join(", ")
    : "Disponibilitatea nu este încă listată";

  const fields = [
    { name: "🔄 Sezon", value: `Sezonul ${season.seasonNumber}`, inline: true },
    { name: "🗓️ Premiera sezonului", value: formatRomanianDate(season.seasonAirDate), inline: true },
    {
      name: `📺 Disponibil în ${regionName(season.watchRegion ?? season.providers?.region ?? "RO")}`,
      value: truncate(platforms, 1024),
      inline: false
    },
    { name: "🎞️ Episoade", value: season.episodeCount ? String(season.episodeCount) : "Neanunțate", inline: true },
    { name: "⏱️ Durată episod", value: season.episodeRuntime ? `${season.episodeRuntime} min` : "Neanunțată", inline: true },
    { name: "🎭 Genuri", value: season.genres?.length ? season.genres.join(", ") : "Neanunțate", inline: false },
    {
      name: "⭐ IMDb (serial)",
      value: ratings.imdb ? `${ratings.imdb}/10${ratings.imdbVotes ? ` · ${ratings.imdbVotes} voturi` : ""}` : "Încă neevaluat",
      inline: true
    },
    { name: "🍅 Rotten Tomatoes (serial)", value: rating(ratings.rottenTomatoes), inline: true },
    { name: "Ⓜ️ Metacritic (serial)", value: rating(ratings.metacritic), inline: true }
  ];

  if (season.seasonName && !new RegExp(`^(season|sezonul?)\\s*${season.seasonNumber}$`, "i").test(season.seasonName)) {
    fields.push({ name: "📖 Titlul sezonului", value: truncate(season.seasonName, 256), inline: false });
  }
  if (season.networks?.length) {
    fields.push({ name: "📡 Rețea originală", value: truncate(season.networks.join(", "), 1024), inline: false });
  }
  if (season.originalTitle && season.originalTitle !== season.title) {
    fields.push({ name: "📺 Titlu original", value: truncate(season.originalTitle, 256), inline: false });
  }

  return {
    color: GOLD,
    title: truncate(`🔄 ${season.title} — Sezonul ${season.seasonNumber}`, 256),
    url: season.tmdbUrl,
    description: `${truncate(season.overview, 900)}\n\n${links}`,
    fields,
    ...(season.posterUrl ? { thumbnail: { url: season.posterUrl } } : {}),
    footer: {
      text: `Le Cinephiles • Platforme: JustWatch via TMDb • Scoruri generale ale serialului: OMDb • Verificat ${new Intl.DateTimeFormat("ro-RO", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Europe/Bucharest"
      }).format(updatedAt)}`
    },
    timestamp: updatedAt.toISOString()
  };
}
