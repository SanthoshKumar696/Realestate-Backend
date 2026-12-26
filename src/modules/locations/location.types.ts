import { z } from "zod";
import { locationSearchSchema, locationSuggestionSchema } from "./location.validation";

export type LocationSuggestionInput = z.infer<typeof locationSuggestionSchema>;
export type LocationField = LocationSuggestionInput["field"];
export type LocationSearchInput = z.infer<typeof locationSearchSchema>;
