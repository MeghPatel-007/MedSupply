/** Response contracts returned by the FastAPI engine, mirrored for TypeScript. */

export type Batch = {
  batch_id: string;
  quantity: number;
  days_to_expiry: number;
};

export type Facility = {
  id: string;
  name: string;
  has_cold_chain: boolean;
};

export type Medicine = {
  id: string;
  name: string;
  requires_cold_chain: boolean;
};

export type InventoryRecord = {
  facility_id: string;
  medicine_id: string;
  lead_time_days: number;
  safety_stock: number;
  avg_daily_demand: number;
  demand_trend: number;
  pipeline_inventory: number;
  batches: Batch[];
};

export type ForecastParameters = {
  buffer_days: number;
  e_min_usable: number;
  epsilon: number;
};

export type BaselineResponse = {
  facilities: Facility[];
  medicines: Medicine[];
  inventory: InventoryRecord[];
  parameters: ForecastParameters;
};

export type Explanation = {
  kind: string;
  why: string;
  factors: string[];
  affected_facilities: string[];
  affected_medicines: string[];
  expected_outcome: string;
  metrics: Record<string, number>;
};

export type BatchProjection = {
  batch_id: string;
  quantity: number;
  days_to_expiry: number;
  usable_units: number;
  waste_units: number;
  waste_risk: boolean;
};

export type MedicineForecast = {
  facility_id: string;
  facility_name: string;
  medicine_id: string;
  medicine_name: string;
  requires_cold_chain: boolean;
  on_hand: number;
  predicted_daily_demand: number;
  days_of_inventory: number;
  lead_time_days: number;
  safety_stock: number;
  stockout_threshold_days: number;
  stockout_risk: boolean;
  days_until_stockout: number;
  batch_projections: BatchProjection[];
  projected_waste_units: number;
  waste_risk: boolean;
  explanation: Explanation | null;
};

export type LateralTransfer = {
  transfer_id: string;
  medicine_id: string;
  medicine_name: string;
  donor_facility_id: string;
  donor_facility_name: string;
  recipient_facility_id: string;
  recipient_facility_name: string;
  quantity: number;
  batch_ids: string[];
  distance_km: number;
  transit_days: number;
  recipient_urgency: number;
  expiry_waste_prevented: number;
  rank: number;
  explanation: Explanation | null;
};

export type ProcurementOrder = {
  order_id: string;
  facility_id: string;
  facility_name: string;
  medicine_id: string;
  medicine_name: string;
  reorder_point: number;
  order_qty: number;
  on_hand: number;
  pipeline_inventory: number;
  transfer_inflow: number;
  projected_waste: number;
  target_stock: number;
  lead_time_days: number;
  explanation: Explanation | null;
};

export type NetworkKpis = {
  facilities: number;
  medicines: number;
  stockout_risks: number;
  waste_risk_batches: number;
  projected_waste_units: number;
  units_on_hand: number;
};

export type AnalysisResponse = {
  surge_multiplier: number;
  kpis: NetworkKpis;
  forecasts: MedicineForecast[];
  transfers: LateralTransfer[];
  procurement_orders: ProcurementOrder[];
};
