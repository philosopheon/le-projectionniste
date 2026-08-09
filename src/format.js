import {
  formatBilingualDate,
  formatEnglishDate,
  formatRomanianDate,
  yearFromIso
} from "./lib/dates.js";

const GOLD = 0xc8a45d;

function truncate(text, maxLength) {
  if (!text || text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1).trimEnd()}…`;
}

function mode(options = {}) {
  return ["en", "ro", "bilingual"].includes(options.outputLanguage)
    ? options.outputLanguage
    : "ro";
}

function copy(en, ro, outputLanguage) {
  if (outputLanguage === "en") return en;
  if (outputLanguage === "bilingual") return `${en} / ${ro}`;
  return ro;
}

function formatDate(isoDate, outputLanguage) {
  if (outputLanguage === "en") return formatEnglishDate(isoDate);
  if (outputLanguage === "bilingual") return formatBilingualDate(isoDate);
  return formatRomanianDate(isoDate);
}

function regionName(region, locale) {
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(region) ?? region;
  } catch {
    return region;
  }
}

function localizedRegion(region, outputLanguage) {
  const english = regionName(region, "en");
  const romanian = regionName(region, "ro");
  if (outputLanguage === "en") return english;
  if (outputLanguage === "bilingual") return english === romanian ? english : `${english} / ${romanian}`;
  return romanian;
}

function localization(item, languagePrefix) {
  return [item.localizations?.primary, item.localizations?.secondary]
    .find((entry) => entry?.language?.toLowerCase().startsWith(languagePrefix));
}

function localizedTitle(item, outputLanguage) {
  const english = localization(item, "en")?.title;
  const romanian = localization(item, "ro")?.title;
  if (outputLanguage === "en") return english || item.title;
  if (outputLanguage === "ro") return romanian || item.title;
  return english || romanian || item.title;
}

function localizedGenres(item, outputLanguage, fallback) {
  const english = localization(item, "en")?.genres?.filter(Boolean) ?? [];
  const romanian = localization(item, "ro")?.genres?.filter(Boolean) ?? [];
  const defaultGenres = item.genres?.filter(Boolean) ?? [];
  if (outputLanguage === "en") return (english.length ? english : defaultGenres).join(", ") || fallback.en;
  if (outputLanguage === "ro") return (romanian.length ? romanian : defaultGenres).join(", ") || fallback.ro;

  const englishText = (english.length ? english : defaultGenres).join(", ");
  const romanianText = romanian.join(", ");
  if (englishText && romanianText && englishText !== romanianText) {
    return `🇬🇧 ${englishText}\n🇷🇴 ${romanianText}`;
  }
  return englishText || romanianText || `${fallback.en} / ${fallback.ro}`;
}

function localizedDescription(item, links, outputLanguage) {
  const english = localization(item, "en")?.overview?.trim();
  const romanian = localization(item, "ro")?.overview?.trim();
  let overview;

  if (outputLanguage === "en") {
    overview = truncate(english || item.overview, 1_500);
  } else if (outputLanguage === "ro") {
    overview = truncate(romanian || item.overview, 1_500);
  } else {
    const sections = [];
    if (english) sections.push(`🇬🇧 **English**\n${truncate(english, 900)}`);
    if (romanian && romanian !== english) sections.push(`🇷🇴 **Română**\n${truncate(romanian, 900)}`);
    if (!sections.length && item.overview) sections.push(truncate(item.overview, 1_800));
    overview = sections.join("\n\n");
  }

  return [overview, links].filter(Boolean).join("\n\n");
}

function rating(value, outputLanguage) {
  return value || copy("Not yet rated", "Încă neevaluat", outputLanguage);
}

function ratingWithVotes(ratings, outputLanguage) {
  if (!ratings.imdb) return copy("Not yet rated", "Încă neevaluat", outputLanguage);
  const votes = ratings.imdbVotes
    ? ` · ${ratings.imdbVotes} ${copy("votes", "voturi", outputLanguage)}`
    : "";
  return `${ratings.imdb}/10${votes}`;
}

function unavailable(outputLanguage) {
  return copy("Not yet announced", "Neanunțat", outputLanguage);
}

function availabilityMissing(outputLanguage) {
  return copy(
    "Streaming availability is not listed yet",
    "Disponibilitatea nu este încă listată",
    outputLanguage
  );
}

function updatedAtText(updatedAt, outputLanguage) {
  const options = {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Bucharest"
  };
  if (outputLanguage === "en") return new Intl.DateTimeFormat("en-GB", options).format(updatedAt);
  if (outputLanguage === "ro") return new Intl.DateTimeFormat("ro-RO", options).format(updatedAt);
  return `${new Intl.DateTimeFormat("en-GB", options).format(updatedAt)} / ${new Intl.DateTimeFormat("ro-RO", options).format(updatedAt)}`;
}

function addTitleFields(fields, item, outputLanguage, icon) {
  const displayTitle = localizedTitle(item, outputLanguage);
  const english = localization(item, "en")?.title;
  const romanian = localization(item, "ro")?.title;

  if (outputLanguage === "bilingual" && romanian && romanian !== displayTitle) {
    fields.push({ name: `🇷🇴 ${copy("Romanian title", "Titlu în română", outputLanguage)}`, value: truncate(romanian, 256), inline: false });
  }
  if (item.originalTitle && item.originalTitle !== displayTitle && item.originalTitle !== english && item.originalTitle !== romanian) {
    fields.push({ name: `${icon} ${copy("Original title", "Titlu original", outputLanguage)}`, value: truncate(item.originalTitle, 256), inline: false });
  }
}

export function buildHeader({ startDate, endDate }, options = {}) {
  const outputLanguage = mode(options);
  return [
    `## 🎞️ ${copy("Weekly international premieres", "Premierele internaționale ale săptămânii", outputLanguage)}`,
    `**${formatDate(startDate, outputLanguage)} — ${formatDate(endDate, outputLanguage)}**`,
    copy(
      "Curated by **Le Projectionniste** for **Les Cinephiles** film society.",
      "Selecție realizată de **Le Projectionniste** pentru societatea de film **Les Cinephiles**.",
      outputLanguage
    ),
    copy("Film data", "Date cinematografice", outputLanguage) + ": **TMDb** • " + copy("Ratings", "Scoruri", outputLanguage) + ": **OMDb**"
  ].join("\n");
}

export function buildMovieEmbed(movie, ratings, options = {}) {
  const outputLanguage = mode(options);
  const updatedAt = options.updatedAt ?? new Date();
  const title = localizedTitle(movie, outputLanguage);
  const year = yearFromIso(movie.releaseDate);
  const links = [
    movie.trailerUrl ? `[Trailer](${movie.trailerUrl})` : null,
    movie.imdbId ? `[IMDb](https://www.imdb.com/title/${movie.imdbId}/)` : null,
    `[TMDb](${movie.tmdbUrl})`
  ].filter(Boolean).join(" • ");

  const fields = [
    { name: `🗓️ ${copy("International release", "Lansare internațională", outputLanguage)}`, value: formatDate(movie.releaseDate, outputLanguage), inline: true },
    { name: `⏱️ ${copy("Runtime", "Durată", outputLanguage)}`, value: movie.runtime ? `${movie.runtime} min` : unavailable(outputLanguage), inline: true },
    { name: `🎭 ${copy("Genres", "Genuri", outputLanguage)}`, value: localizedGenres(movie, outputLanguage, { en: "Not announced", ro: "Neanunțate" }), inline: false },
    { name: "⭐ IMDb", value: ratingWithVotes(ratings, outputLanguage), inline: true },
    { name: "🍅 Rotten Tomatoes", value: rating(ratings.rottenTomatoes, outputLanguage), inline: true },
    { name: "Ⓜ️ Metacritic", value: rating(ratings.metacritic, outputLanguage), inline: true }
  ];
  addTitleFields(fields, movie, outputLanguage, "🎞️");

  return {
    color: GOLD,
    title: truncate(`🎬 ${title}${year ? ` (${year})` : ""}`, 256),
    url: movie.imdbId ? `https://www.imdb.com/title/${movie.imdbId}/` : movie.tmdbUrl,
    description: localizedDescription(movie, links, outputLanguage),
    fields,
    ...(movie.posterUrl ? { thumbnail: { url: movie.posterUrl } } : {}),
    footer: {
      text: `Les Cinephiles • TMDb + OMDb • ${copy("Ratings checked", "Scoruri verificate", outputLanguage)} ${updatedAtText(updatedAt, outputLanguage)}`
    },
    timestamp: updatedAt.toISOString()
  };
}

export function buildSeriesHeader({ startDate, endDate }, { watchRegion = "RO", ...options } = {}) {
  const outputLanguage = mode(options);
  const region = localizedRegion(watchRegion, outputLanguage);
  return [
    `## 📺 ${copy("New series of the week", "Noile seriale ale săptămânii", outputLanguage)}`,
    `**${formatDate(startDate, outputLanguage)} — ${formatDate(endDate, outputLanguage)}**`,
    copy(
      `Brand-new series available by subscription in **${region}**.`,
      `Seriale complet noi disponibile prin abonament în **${region}**.`,
      outputLanguage
    ),
    copy(
      "Curated by **Le Projectionniste** for **Les Cinephiles** film society.",
      "Selecție realizată de **Le Projectionniste** pentru societatea de film **Les Cinephiles**.",
      outputLanguage
    ),
    `${copy("TV data", "Date TV", outputLanguage)}: **TMDb** • ${copy("Availability", "Disponibilitate", outputLanguage)}: **JustWatch** • ${copy("Ratings", "Scoruri", outputLanguage)}: **OMDb**`
  ].join("\n");
}

export function buildSeriesEmbed(series, ratings, options = {}) {
  const outputLanguage = mode(options);
  const updatedAt = options.updatedAt ?? new Date();
  const title = localizedTitle(series, outputLanguage);
  const year = yearFromIso(series.firstAirDate);
  const providerLink = series.providers?.link;
  const links = [
    series.trailerUrl ? `[Trailer](${series.trailerUrl})` : null,
    series.imdbId ? `[IMDb](https://www.imdb.com/title/${series.imdbId}/)` : null,
    `[TMDb](${series.tmdbUrl})`,
    providerLink ? `[${copy("Where to watch", "Unde poate fi urmărit", outputLanguage)}](${providerLink})` : null
  ].filter(Boolean).join(" • ");
  const platforms = series.providers?.subscription?.length
    ? series.providers.subscription.join(", ")
    : availabilityMissing(outputLanguage);
  const region = localizedRegion(series.watchRegion ?? series.providers?.region ?? "RO", outputLanguage);

  const fields = [
    { name: `🗓️ ${copy("Premiere", "Premieră", outputLanguage)}`, value: formatDate(series.firstAirDate, outputLanguage), inline: true },
    { name: `📺 ${copy(`Available in ${region}`, `Disponibil în ${region}`, outputLanguage)}`, value: truncate(platforms, 1024), inline: true },
    { name: `⏱️ ${copy("Episode runtime", "Durată episod", outputLanguage)}`, value: series.episodeRuntime ? `${series.episodeRuntime} min` : unavailable(outputLanguage), inline: true },
    { name: `🎭 ${copy("Genres", "Genuri", outputLanguage)}`, value: localizedGenres(series, outputLanguage, { en: "Not announced", ro: "Neanunțate" }), inline: false },
    { name: "⭐ IMDb", value: ratingWithVotes(ratings, outputLanguage), inline: true },
    { name: "🍅 Rotten Tomatoes", value: rating(ratings.rottenTomatoes, outputLanguage), inline: true },
    { name: "Ⓜ️ Metacritic", value: rating(ratings.metacritic, outputLanguage), inline: true }
  ];
  if (series.networks?.length) fields.push({ name: `📡 ${copy("Original network", "Rețea originală", outputLanguage)}`, value: truncate(series.networks.join(", "), 1024), inline: false });
  addTitleFields(fields, series, outputLanguage, "📺");

  return {
    color: GOLD,
    title: truncate(`📺 ${title}${year ? ` (${year})` : ""}`, 256),
    url: series.imdbId ? `https://www.imdb.com/title/${series.imdbId}/` : series.tmdbUrl,
    description: localizedDescription(series, links, outputLanguage),
    fields,
    ...(series.posterUrl ? { thumbnail: { url: series.posterUrl } } : {}),
    footer: {
      text: `Les Cinephiles • JustWatch via TMDb • OMDb • ${copy("Checked", "Verificat", outputLanguage)} ${updatedAtText(updatedAt, outputLanguage)}`
    },
    timestamp: updatedAt.toISOString()
  };
}

export function buildReturningSeasonsHeader({ startDate, endDate }, { watchRegion = "RO", ...options } = {}) {
  const outputLanguage = mode(options);
  const region = localizedRegion(watchRegion, outputLanguage);
  return [
    `## 🔄 ${copy("Returning seasons of the week", "Sezoanele noi ale săptămânii", outputLanguage)}`,
    `**${formatDate(startDate, outputLanguage)} — ${formatDate(endDate, outputLanguage)}**`,
    copy(
      `New seasons of returning series, available by subscription in **${region}**.`,
      `Sezoane noi ale unor seriale existente, disponibile prin abonament în **${region}**.`,
      outputLanguage
    ),
    copy(
      "Curated by **Le Projectionniste** for **Les Cinephiles** film society.",
      "Selecție realizată de **Le Projectionniste** pentru societatea de film **Les Cinephiles**.",
      outputLanguage
    ),
    `${copy("TV data", "Date TV", outputLanguage)}: **TMDb** • ${copy("Availability", "Disponibilitate", outputLanguage)}: **JustWatch** • ${copy("OMDb ratings refer to the series as a whole", "Scorurile OMDb sunt ale serialului în ansamblu", outputLanguage)}.`
  ].join("\n");
}

export function buildReturningSeasonEmbed(season, ratings, options = {}) {
  const outputLanguage = mode(options);
  const updatedAt = options.updatedAt ?? new Date();
  const title = localizedTitle(season, outputLanguage);
  const providerLink = season.providers?.link;
  const links = [
    season.trailerUrl ? `[Trailer](${season.trailerUrl})` : null,
    season.imdbId ? `[${copy("IMDb – series", "IMDb – serial", outputLanguage)}](https://www.imdb.com/title/${season.imdbId}/)` : null,
    `[${copy("TMDb – season", "TMDb – sezon", outputLanguage)}](${season.tmdbUrl})`,
    providerLink ? `[${copy("Where to watch", "Unde poate fi urmărit", outputLanguage)}](${providerLink})` : null
  ].filter(Boolean).join(" • ");
  const platforms = season.providers?.subscription?.length
    ? season.providers.subscription.join(", ")
    : availabilityMissing(outputLanguage);
  const region = localizedRegion(season.watchRegion ?? season.providers?.region ?? "RO", outputLanguage);

  const fields = [
    { name: `🔄 ${copy("Season", "Sezon", outputLanguage)}`, value: copy(`Season ${season.seasonNumber}`, `Sezonul ${season.seasonNumber}`, outputLanguage), inline: true },
    { name: `🗓️ ${copy("Season premiere", "Premiera sezonului", outputLanguage)}`, value: formatDate(season.seasonAirDate, outputLanguage), inline: true },
    { name: `📺 ${copy(`Available in ${region}`, `Disponibil în ${region}`, outputLanguage)}`, value: truncate(platforms, 1024), inline: false },
    { name: `🎞️ ${copy("Episodes", "Episoade", outputLanguage)}`, value: season.episodeCount ? String(season.episodeCount) : unavailable(outputLanguage), inline: true },
    { name: `⏱️ ${copy("Episode runtime", "Durată episod", outputLanguage)}`, value: season.episodeRuntime ? `${season.episodeRuntime} min` : unavailable(outputLanguage), inline: true },
    { name: `🎭 ${copy("Genres", "Genuri", outputLanguage)}`, value: localizedGenres(season, outputLanguage, { en: "Not announced", ro: "Neanunțate" }), inline: false },
    { name: `⭐ IMDb ${copy("(series)", "(serial)", outputLanguage)}`, value: ratingWithVotes(ratings, outputLanguage), inline: true },
    { name: `🍅 Rotten Tomatoes ${copy("(series)", "(serial)", outputLanguage)}`, value: rating(ratings.rottenTomatoes, outputLanguage), inline: true },
    { name: `Ⓜ️ Metacritic ${copy("(series)", "(serial)", outputLanguage)}`, value: rating(ratings.metacritic, outputLanguage), inline: true }
  ];
  const englishSeasonName = localization(season, "en")?.seasonName;
  const romanianSeasonName = localization(season, "ro")?.seasonName;
  const seasonName = outputLanguage === "ro" ? romanianSeasonName || season.seasonName : englishSeasonName || season.seasonName;
  if (seasonName && !new RegExp(`^(season|sezonul?)\\s*${season.seasonNumber}$`, "i").test(seasonName)) {
    fields.push({ name: `📖 ${copy("Season title", "Titlul sezonului", outputLanguage)}`, value: truncate(seasonName, 256), inline: false });
  }
  if (season.networks?.length) fields.push({ name: `📡 ${copy("Original network", "Rețea originală", outputLanguage)}`, value: truncate(season.networks.join(", "), 1024), inline: false });
  addTitleFields(fields, season, outputLanguage, "📺");

  return {
    color: GOLD,
    title: truncate(`🔄 ${title} — ${copy(`Season ${season.seasonNumber}`, `Sezonul ${season.seasonNumber}`, outputLanguage)}`, 256),
    url: season.tmdbUrl,
    description: localizedDescription(season, links, outputLanguage),
    fields,
    ...(season.posterUrl ? { thumbnail: { url: season.posterUrl } } : {}),
    footer: {
      text: `Les Cinephiles • JustWatch via TMDb • ${copy("Overall series ratings", "Scoruri generale ale serialului", outputLanguage)}: OMDb • ${copy("Checked", "Verificat", outputLanguage)} ${updatedAtText(updatedAt, outputLanguage)}`
    },
    timestamp: updatedAt.toISOString()
  };
}

export function buildEpisodesHeader({ startDate, endDate }, { watchRegion = "RO", ...options } = {}) {
  const outputLanguage = mode(options);
  const region = localizedRegion(watchRegion, outputLanguage);
  return [
    `## ⏭️ ${copy("New weekly episodes", "Episoadele noi ale săptămânii", outputLanguage)}`,
    `**${formatDate(startDate, outputLanguage)} — ${formatDate(endDate, outputLanguage)}**`,
    copy(
      `New episodes of weekly series available by subscription in **${region}**.`,
      `Episoade noi din seriale cu difuzare săptămânală, disponibile prin abonament în **${region}**.`,
      outputLanguage
    ),
    copy(
      "Episode 1 is covered by the new-series and new-season selections.",
      "Episodul 1 este acoperit de selecțiile de seriale și sezoane noi.",
      outputLanguage
    ),
    copy(
      "Curated by **Le Projectionniste** for **Les Cinephiles** film society.",
      "Selecție realizată de **Le Projectionniste** pentru societatea de film **Les Cinephiles**.",
      outputLanguage
    ),
    `${copy("TV data", "Date TV", outputLanguage)}: **TMDb** • ${copy("Availability", "Disponibilitate", outputLanguage)}: **JustWatch** • ${copy("OMDb ratings refer to the series as a whole", "Scorurile OMDb sunt ale serialului în ansamblu", outputLanguage)}.`
  ].join("\n");
}

export function buildEpisodeEmbed(episode, ratings, options = {}) {
  const outputLanguage = mode(options);
  const updatedAt = options.updatedAt ?? new Date();
  const title = localizedTitle(episode, outputLanguage);
  const primaryEpisodeName = localization(episode, "en")?.episodeName;
  const secondaryEpisodeName = localization(episode, "ro")?.episodeName;
  const episodeName = outputLanguage === "ro"
    ? secondaryEpisodeName || episode.episodeName
    : primaryEpisodeName || episode.episodeName;
  const providerLink = episode.providers?.link;
  const links = [
    episode.trailerUrl ? `[Trailer](${episode.trailerUrl})` : null,
    episode.imdbId ? `[${copy("IMDb – series", "IMDb – serial", outputLanguage)}](https://www.imdb.com/title/${episode.imdbId}/)` : null,
    `[${copy("TMDb – episode", "TMDb – episod", outputLanguage)}](${episode.tmdbUrl})`,
    providerLink ? `[${copy("Where to watch", "Unde poate fi urmărit", outputLanguage)}](${providerLink})` : null
  ].filter(Boolean).join(" • ");
  const platforms = episode.providers?.subscription?.length
    ? episode.providers.subscription.join(", ")
    : availabilityMissing(outputLanguage);
  const region = localizedRegion(episode.watchRegion ?? episode.providers?.region ?? "RO", outputLanguage);
  const episodeCode = `S${String(episode.seasonNumber).padStart(2, "0")}E${String(episode.episodeNumber).padStart(2, "0")}`;
  const fields = [
    { name: `⏭️ ${copy("Episode", "Episod", outputLanguage)}`, value: `${episodeCode}${episodeName ? ` — ${truncate(episodeName, 220)}` : ""}`, inline: false },
    { name: `🗓️ ${copy("Air date", "Data difuzării", outputLanguage)}`, value: formatDate(episode.episodeAirDate, outputLanguage), inline: true },
    { name: `⏱️ ${copy("Runtime", "Durată", outputLanguage)}`, value: episode.episodeRuntime ? `${episode.episodeRuntime} min` : unavailable(outputLanguage), inline: true },
    { name: `📺 ${copy(`Available in ${region}`, `Disponibil în ${region}`, outputLanguage)}`, value: truncate(platforms, 1024), inline: false },
    { name: `🎭 ${copy("Genres", "Genuri", outputLanguage)}`, value: localizedGenres(episode, outputLanguage, { en: "Not announced", ro: "Neanunțate" }), inline: false },
    { name: `⭐ IMDb ${copy("(series)", "(serial)", outputLanguage)}`, value: ratingWithVotes(ratings, outputLanguage), inline: true },
    { name: `🍅 Rotten Tomatoes ${copy("(series)", "(serial)", outputLanguage)}`, value: rating(ratings.rottenTomatoes, outputLanguage), inline: true },
    { name: `Ⓜ️ Metacritic ${copy("(series)", "(serial)", outputLanguage)}`, value: rating(ratings.metacritic, outputLanguage), inline: true }
  ];
  if (episode.networks?.length) fields.push({ name: `📡 ${copy("Original network", "Rețea originală", outputLanguage)}`, value: truncate(episode.networks.join(", "), 1024), inline: false });
  addTitleFields(fields, episode, outputLanguage, "📺");

  return {
    color: GOLD,
    title: truncate(`⏭️ ${title} — ${episodeCode}`, 256),
    url: episode.tmdbUrl,
    description: localizedDescription(episode, links, outputLanguage),
    fields,
    ...(episode.posterUrl ? { thumbnail: { url: episode.posterUrl } } : {}),
    footer: {
      text: `Les Cinephiles • JustWatch via TMDb • ${copy("Overall series ratings", "Scoruri generale ale serialului", outputLanguage)}: OMDb • ${copy("Checked", "Verificat", outputLanguage)} ${updatedAtText(updatedAt, outputLanguage)}`
    },
    timestamp: updatedAt.toISOString()
  };
}

function documentaryTypeLabel(item, outputLanguage) {
  if (item.documentaryType === "movie") return copy("Documentary film", "Film documentar", outputLanguage);
  if (item.documentaryType === "season") {
    return copy(
      `Season ${item.seasonNumber} of a documentary series`,
      `Sezonul ${item.seasonNumber} al unei serii documentare`,
      outputLanguage
    );
  }
  return String(item.seriesType).toLowerCase() === "miniseries"
    ? copy("Documentary miniseries", "Miniserie documentară", outputLanguage)
    : copy("Documentary series", "Serie documentară", outputLanguage);
}

function documentaryDate(item) {
  if (item.documentaryType === "movie") return item.releaseDate;
  if (item.documentaryType === "season") return item.seasonAirDate;
  return item.firstAirDate;
}

export function buildDocumentariesHeader({ startDate, endDate }, { watchRegion = "RO", ...options } = {}) {
  const outputLanguage = mode(options);
  const region = localizedRegion(watchRegion, outputLanguage);
  return [
    `## 🎥 ${copy("New documentaries of the week", "Documentarele noi ale săptămânii", outputLanguage)}`,
    `**${formatDate(startDate, outputLanguage)} — ${formatDate(endDate, outputLanguage)}**`,
    copy(
      `New documentary films, docuseries and documentary seasons available by subscription in **${region}**.`,
      `Filme documentare, docuserii și sezoane documentare noi disponibile prin abonament în **${region}**.`,
      outputLanguage
    ),
    copy(
      "Curated by **Le Projectionniste** for **Les Cinephiles** film society.",
      "Selecție realizată de **Le Projectionniste** pentru societatea de film **Les Cinephiles**.",
      outputLanguage
    ),
    `${copy("Data", "Date", outputLanguage)}: **TMDb** • ${copy("Availability", "Disponibilitate", outputLanguage)}: **JustWatch** • ${copy("Ratings", "Scoruri", outputLanguage)}: **OMDb**`
  ].join("\n");
}

export function buildDocumentaryEmbed(item, ratings, options = {}) {
  const outputLanguage = mode(options);
  const updatedAt = options.updatedAt ?? new Date();
  const title = localizedTitle(item, outputLanguage);
  const providerLink = item.providers?.link;
  const isMovie = item.documentaryType === "movie";
  const isSeason = item.documentaryType === "season";
  const scoreScope = isMovie ? "" : ` ${copy("(series)", "(serie)", outputLanguage)}`;
  const links = [
    item.trailerUrl ? `[Trailer](${item.trailerUrl})` : null,
    item.imdbId ? `[IMDb${scoreScope}](https://www.imdb.com/title/${item.imdbId}/)` : null,
    `[TMDb](${item.tmdbUrl})`,
    providerLink ? `[${copy("Where to watch", "Unde poate fi urmărit", outputLanguage)}](${providerLink})` : null
  ].filter(Boolean).join(" • ");
  const platforms = item.providers?.subscription?.length
    ? item.providers.subscription.join(", ")
    : availabilityMissing(outputLanguage);
  const region = localizedRegion(item.watchRegion ?? item.providers?.region ?? "RO", outputLanguage);
  const fields = [
    { name: `🎞️ ${copy("Type", "Tip", outputLanguage)}`, value: documentaryTypeLabel(item, outputLanguage), inline: true },
    { name: `🗓️ ${isSeason ? copy("Season premiere", "Premiera sezonului", outputLanguage) : copy("Premiere", "Premieră", outputLanguage)}`, value: formatDate(documentaryDate(item), outputLanguage), inline: true },
    { name: `📺 ${copy(`Available in ${region}`, `Disponibil în ${region}`, outputLanguage)}`, value: truncate(platforms, 1024), inline: false }
  ];

  if (isMovie) {
    fields.push({ name: `⏱️ ${copy("Runtime", "Durată", outputLanguage)}`, value: item.runtime ? `${item.runtime} min` : unavailable(outputLanguage), inline: true });
  } else {
    fields.push(
      { name: `🎞️ ${copy("Episodes", "Episoade", outputLanguage)}`, value: item.episodeCount || item.numberOfEpisodes ? String(item.episodeCount ?? item.numberOfEpisodes) : unavailable(outputLanguage), inline: true },
      { name: `⏱️ ${copy("Episode runtime", "Durată episod", outputLanguage)}`, value: item.episodeRuntime ? `${item.episodeRuntime} min` : unavailable(outputLanguage), inline: true }
    );
  }
  fields.push(
    { name: `🎭 ${copy("Genres", "Genuri", outputLanguage)}`, value: localizedGenres(item, outputLanguage, { en: "Documentary", ro: "Documentar" }), inline: false },
    { name: `⭐ IMDb${scoreScope}`, value: ratingWithVotes(ratings, outputLanguage), inline: true },
    { name: `🍅 Rotten Tomatoes${scoreScope}`, value: rating(ratings.rottenTomatoes, outputLanguage), inline: true },
    { name: `Ⓜ️ Metacritic${scoreScope}`, value: rating(ratings.metacritic, outputLanguage), inline: true }
  );

  const englishSeasonName = localization(item, "en")?.seasonName;
  const romanianSeasonName = localization(item, "ro")?.seasonName;
  const seasonName = outputLanguage === "ro" ? romanianSeasonName || item.seasonName : englishSeasonName || item.seasonName;
  if (isSeason && seasonName && !new RegExp(`^(season|sezon(?:ul)?)\\s*${item.seasonNumber}$`, "i").test(seasonName)) {
    fields.push({ name: `📖 ${copy("Season title", "Titlul sezonului", outputLanguage)}`, value: truncate(seasonName, 256), inline: false });
  }
  if (item.networks?.length) fields.push({ name: `📡 ${copy("Original network", "Rețea originală", outputLanguage)}`, value: truncate(item.networks.join(", "), 1024), inline: false });
  addTitleFields(fields, item, outputLanguage, "🎥");

  const year = yearFromIso(documentaryDate(item));
  const titleSuffix = isSeason
    ? ` — ${copy(`Season ${item.seasonNumber}`, `Sezonul ${item.seasonNumber}`, outputLanguage)}`
    : year ? ` (${year})` : "";
  return {
    color: GOLD,
    title: truncate(`🎥 ${title}${titleSuffix}`, 256),
    url: item.tmdbUrl,
    description: localizedDescription(item, links, outputLanguage),
    fields,
    ...(item.posterUrl ? { thumbnail: { url: item.posterUrl } } : {}),
    footer: {
      text: `Les Cinephiles • JustWatch via TMDb • OMDb${isMovie ? "" : ` ${copy("(series as a whole)", "(seria în ansamblu)", outputLanguage)}`} • ${copy("Checked", "Verificat", outputLanguage)} ${updatedAtText(updatedAt, outputLanguage)}`
    },
    timestamp: updatedAt.toISOString()
  };
}
