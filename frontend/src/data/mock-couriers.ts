import { Courier } from "@/types";

export const MOCK_COURIERS: Courier[] = [
  {
    id: "courier-1",
    name: "Steadfast Courier",
    code: "steadfast",
    isEnabled: true,
    standardRateDhaka: 60,
    standardRateOutside: 120,
    codFeePercent: 1.0,
  },
  {
    id: "courier-2",
    name: "Pathao Courier",
    code: "pathao",
    isEnabled: true,
    standardRateDhaka: 65,
    standardRateOutside: 130,
    codFeePercent: 1.0,
  },
  {
    id: "courier-3",
    name: "REDX Logistics",
    code: "redx",
    isEnabled: true,
    standardRateDhaka: 60,
    standardRateOutside: 125,
    codFeePercent: 1.5,
  },
];
