import { LocationSuggestionInput } from "./location.types";
import { locationRepository } from "./location.repository";

export const locationService = {
  suggest(input: LocationSuggestionInput) {
    return locationRepository.suggest(input);
  },

  search(input: Parameters<typeof locationRepository.search>[0]) {
    return locationRepository.search(input);
  },
};
