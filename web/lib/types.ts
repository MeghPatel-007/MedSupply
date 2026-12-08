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
};
