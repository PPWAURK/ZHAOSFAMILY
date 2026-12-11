/** Upload folder (and public-read prefix) for restaurant photos. */
export const STORE_PHOTO_FOLDER = 'stores/photos';

/**
 * Longest side of a stored/served store photo. About 3x a phone card width, so
 * it stays sharp on retina screens while a 15 MB camera original becomes
 * roughly 200 KB.
 */
export const STORE_PHOTO_MAX_DIMENSION = 1280;
export const STORE_PHOTO_JPEG_QUALITY = 80;

/** Originals at or below this are already web-sized: stream them untouched. */
export const STORE_PHOTO_PASSTHROUGH_MAX_BYTES = 300 * 1024;

/** Refuse to decode absurdly large sources in memory; stream them instead. */
export const STORE_PHOTO_MAX_SOURCE_BYTES = 40 * 1024 * 1024;

/** Photo URLs embed a uuid and are replaced, never edited in place. */
export const STORE_PHOTO_CACHE_CONTROL = 'public, max-age=86400';
