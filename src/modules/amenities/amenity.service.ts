import { amenityRepository } from "./amenity.repository";

export const amenityService = {
  list(search?: string) {
    return amenityRepository.list(search);
  },
};
