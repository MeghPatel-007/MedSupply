import type {
  AnalysisResponse,
  BaselineResponse,
  Explanation,
  LateralTransfer,
  MedicineForecast,
  ProcurementOrder,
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
    explanation: null,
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

export const transferExplanation: Explanation = {
  kind: "lateral_transfer",
  why: "Facility A / Medicine X projects 4.0 days of inventory against a 5.0-day threshold at 1.00x Surge Multiplier, while Facility B holds 80.0 units above its Safety Stock of 20.0. Drawing 4.75 units first-expired-first-out from batch B-X-02 and moving them 45 km in 1 day(s) prevents 4.8 units from expiring.",
  factors: [
    "recipient_stockout_risk",
    "donor_surplus_above_safety_stock",
    "fefo_batch_selection",
    "near_expiry_waste_prevented",
  ],
  affected_facilities: ["B", "A"],
  affected_medicines: ["X"],
  expected_outcome:
    "4.75 units reach Facility A in 1 day(s), lifting days of inventory to 7.8 while Facility B stays at or above its Safety Stock.",
  metrics: {
    units_moved: 4.75,
    expiry_waste_prevented: 4.75,
    recipient_days_of_inventory_after: 7.8,
    distance_km: 45,
    transit_days: 1,
    recipient_urgency: 1,
  },
};

export const transferRecommendation: LateralTransfer = {
  transfer_id: "LT-X-B-A",
  medicine_id: "X",
  medicine_name: "Medicine X",
  donor_facility_id: "B",
  donor_facility_name: "Facility B",
  recipient_facility_id: "A",
  recipient_facility_name: "Facility A",
  quantity: 4.75,
  batch_ids: ["B-X-02"],
  distance_km: 45,
  transit_days: 1,
  recipient_urgency: 1,
  expiry_waste_prevented: 4.75,
  rank: 1,
  explanation: transferExplanation,
};

export const secondTransferRecommendation: LateralTransfer = {
  transfer_id: "LT-Y-A-B",
  medicine_id: "Y",
  medicine_name: "Medicine Y",
  donor_facility_id: "A",
  donor_facility_name: "Facility A",
  recipient_facility_id: "B",
  recipient_facility_name: "Facility B",
  quantity: 6,
  batch_ids: ["A-Y-01"],
  distance_km: 45,
  transit_days: 1,
  recipient_urgency: 2,
  expiry_waste_prevented: 0,
  rank: 2,
  explanation: {
    kind: "lateral_transfer",
    why: "Facility B / Medicine Y projects 5.0 days of inventory against a 7.0-day threshold at 2.00x Surge Multiplier, while Facility A holds 56.0 units above its Safety Stock of 24.0. Drawing 6.00 units first-expired-first-out from batch A-Y-01 and moving them 45 km in 1 day(s) prevents 0.0 units from expiring.",
    factors: [
      "recipient_stockout_risk",
      "donor_surplus_above_safety_stock",
      "fefo_batch_selection",
      "cold_chain_compatible",
    ],
    affected_facilities: ["A", "B"],
    affected_medicines: ["Y"],
    expected_outcome:
      "6.00 units reach Facility B in 1 day(s), lifting days of inventory to 8.0 while Facility A stays at or above its Safety Stock.",
    metrics: {
      units_moved: 6,
      expiry_waste_prevented: 0,
      recipient_days_of_inventory_after: 8,
      distance_km: 45,
      transit_days: 1,
      recipient_urgency: 2,
    },
  },
};

export const procurementRecommendation: ProcurementOrder = {
  order_id: "PO-X-A",
  facility_id: "A",
  facility_name: "Facility A",
  medicine_id: "X",
  medicine_name: "Medicine X",
  reorder_point: 9.75,
  order_qty: 1.25,
  on_hand: 5,
  pipeline_inventory: 0,
  transfer_inflow: 4.75,
  projected_waste: 0,
  target_stock: 11,
  lead_time_days: 3,
  explanation: {
    kind: "procurement_order",
    why: "Facility A / Medicine X projects 9.75 units of cover against a Reorder Point of 9.75 at 1.00x Surge Multiplier. The 4.75 units recommended for lateral transfer are netted out first, so the same shortage is never ordered twice.",
    factors: ["below_reorder_point", "transfer_inflow_netted", "stockout_risk"],
    affected_facilities: ["A"],
    affected_medicines: ["X"],
    expected_outcome:
      "Order 1.25 units to reach 11.00 units of cover; the supplier lead time is 3 day(s).",
    metrics: {
      order_qty: 1.25,
      reorder_point: 9.75,
      projected_units: 9.75,
      target_stock: 11,
      transfer_inflow: 4.75,
      projected_waste: 0,
      lead_time_days: 3,
    },
  },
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
  transfers: [transferRecommendation, secondTransferRecommendation],
  procurement_orders: [procurementRecommendation],
};
