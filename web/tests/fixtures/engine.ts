import type {
  AnalysisResponse,
  BaselineResponse,
  MedicineForecast,
} from "@/lib/types";

type RowOptions = {
  facility: "A" | "B" | "C";
  medicine: "X" | "Y" | "Z";
  onHand: number;
  demand: number;
  doi: number;
  leadTime: number;
  stockoutRisk: boolean;
  wasteRisk?: boolean;
  wasteUnits?: number;
};

function forecastRow(options: RowOptions): MedicineForecast {
  const {
    facility,
    medicine,
    onHand,
    demand,
    doi,
    leadTime,
    stockoutRisk,
    wasteRisk = false,
    wasteUnits = 0,
  } = options;

  return {
    facility_id: facility,
    facility_name: `Facility ${facility}`,
    medicine_id: medicine,
    medicine_name: `Medicine ${medicine}`,
    requires_cold_chain: medicine === "Y",
    on_hand: onHand,
    predicted_daily_demand: demand,
    days_of_inventory: doi,
    lead_time_days: leadTime,
    safety_stock: 6,
    stockout_threshold_days: leadTime + 2,
    stockout_risk: stockoutRisk,
    days_until_stockout: doi,
    batch_projections: [
      {
        batch_id: `${facility}-${medicine}-01`,
        quantity: onHand,
        days_to_expiry: 120,
        usable_units: onHand - wasteUnits,
        waste_units: wasteUnits,
        waste_risk: wasteRisk,
      },
    ],
    projected_waste_units: wasteUnits,
    waste_risk: wasteRisk,
  };
}

export const baselineSnapshot: BaselineResponse = {
  facilities: [
    { id: "A", name: "Facility A", has_cold_chain: true },
    { id: "B", name: "Facility B", has_cold_chain: true },
    { id: "C", name: "Facility C", has_cold_chain: true },
  ],
  medicines: [
    { id: "X", name: "Medicine X", requires_cold_chain: false },
    { id: "Y", name: "Medicine Y", requires_cold_chain: true },
    { id: "Z", name: "Medicine Z", requires_cold_chain: false },
  ],
  inventory: [],
  parameters: { buffer_days: 2, e_min_usable: 3, epsilon: 0.01 },
};

export const analysisResponse: AnalysisResponse = {
  surge_multiplier: 1,
  kpis: {
    facilities: 3,
    medicines: 3,
    stockout_risks: 1,
    waste_risk_batches: 1,
    projected_waste_units: 34.6,
    units_on_hand: 385,
  },
  forecasts: [
    forecastRow({
      facility: "A",
      medicine: "X",
      onHand: 5,
      demand: 1.25,
      doi: 4,
      leadTime: 3,
      stockoutRisk: true,
    }),
    forecastRow({
      facility: "B",
      medicine: "X",
      onHand: 100,
      demand: 0.6,
      doi: 166.67,
      leadTime: 3,
      stockoutRisk: false,
      wasteRisk: true,
      wasteUnits: 34.6,
    }),
    forecastRow({
      facility: "C",
      medicine: "X",
      onHand: 20,
      demand: 0.5,
      doi: 40,
      leadTime: 4,
      stockoutRisk: false,
    }),
    forecastRow({
      facility: "A",
      medicine: "Y",
      onHand: 80,
      demand: 2.5,
      doi: 32,
      leadTime: 3,
      stockoutRisk: false,
    }),
    forecastRow({
      facility: "B",
      medicine: "Y",
      onHand: 10,
      demand: 1,
      doi: 10,
      leadTime: 5,
      stockoutRisk: false,
    }),
    forecastRow({
      facility: "C",
      medicine: "Y",
      onHand: 15,
      demand: 1.2,
      doi: 12.5,
      leadTime: 5,
      stockoutRisk: false,
    }),
    forecastRow({
      facility: "A",
      medicine: "Z",
      onHand: 20,
      demand: 1,
      doi: 20,
      leadTime: 4,
      stockoutRisk: false,
    }),
    forecastRow({
      facility: "B",
      medicine: "Z",
      onHand: 15,
      demand: 1,
      doi: 15,
      leadTime: 4,
      stockoutRisk: false,
    }),
    forecastRow({
      facility: "C",
      medicine: "Z",
      onHand: 120,
      demand: 1.5,
      doi: 80,
      leadTime: 4,
      stockoutRisk: false,
    }),
  ],
};
