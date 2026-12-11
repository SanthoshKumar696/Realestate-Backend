import { z } from "zod";
import { locationSuggestionSchema } from "./location.validation";

export type LocationSuggestionInput = z.infer<typeof locationSuggestionSchema>;
export type LocationField = LocationSuggestionInput["field"];
