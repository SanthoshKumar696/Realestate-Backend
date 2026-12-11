import { AreaUnit } from "@prisma/client";

const squareMeterFactors: Record<AreaUnit, number> = {
  SQ_METER: 1,
  SQ_FEET: 0.09290304,
  ACRE: 4046.8564224,
  CENT: 40.468564224,
  GROUND: 222.967296,
  HECTARE: 10000,
};

export const areaToSquareMeters = (value: number, unit: AreaUnit): number =>
  value * squareMeterFactors[unit];
