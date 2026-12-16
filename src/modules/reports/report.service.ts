import { CreatePropertyReportInput } from "./report.validation";
import { reportRepository } from "./report.repository";

export const reportService = {
  create(propertyId: number, input: CreatePropertyReportInput) {
    return reportRepository.createForPublicProperty(propertyId, input);
  },
};
