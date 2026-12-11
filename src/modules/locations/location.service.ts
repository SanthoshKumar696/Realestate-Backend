import { LocationSuggestionInput } from "./location.types";
import { locationRepository } from "./location.repository";

export const locationService = {
  suggest(input: LocationSuggestionInput) {
    return locationRepository.suggest(input);
  },
};
