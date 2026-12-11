import { z } from "zod";
import { uploadDocumentSchema } from "./document.validation";

export type UploadDocumentInput = z.infer<typeof uploadDocumentSchema>;
