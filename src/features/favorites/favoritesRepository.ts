import type { FavoritesRepository } from "./repository";
import { LocalFavoritesRepository } from "./localFavoritesRepository";

/**
 * App-wide favorites repository. The app runs purely in the browser, so this is
 * a LocalFavoritesRepository backed by `window.localStorage`. Consumers
 * (useFavorites) see the async FavoritesRepository interface.
 */
export const favoritesRepository: FavoritesRepository =
  new LocalFavoritesRepository(window.localStorage);
