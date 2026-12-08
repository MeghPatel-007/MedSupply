"use client";

import { useEffect, useState } from "react";

import { DoiRunwayChart } from "@/components/dashboard/doi-runway-chart";
import { ForecastTable } from "@/components/dashboard/forecast-table";
import { KpiBentoRow } from "@/components/dashboard/kpi-bento-row";
import { Recommendations } from "@/components/dashboard/recommendations";
import type { AnalysisResponse, BaselineResponse } from "@/lib/types";

/**
 * Client-side slice of the workspace. Simulation state lives in the browser
 * (ADR-0001), so the baseline and the analysis are fetched per session instead
 * of being cached on the server.
 */
export function ForecastWorkspace() {
  const [snapshot, setSnapshot] = useState<BaselineResponse | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [baselineResponse, analysisResponse] = await Promise.all([
          fetch("/api/baseline"),
          fetch("/api/analyze", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ surge_multiplier: 1 }),
          }),
        ]);

        if (!baselineResponse.ok || !analysisResponse.ok) {
          throw new Error("engine request failed");
        }

        const [baseline, analysis] = await Promise.all([
          baselineResponse.json() as Promise<BaselineResponse>,
          analysisResponse.json() as Promise<AnalysisResponse>,
        ]);

        if (!cancelled) {
          setSnapshot(baseline);
          setAnalysis(analysis);
        }
      } catch {
        if (!cancelled) {
          setError("The AI engine did not respond. Check that it is running on port 8000.");
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <section aria-label="Network overview" className="band-dark bg-abyssal-ink text-paper">
        <div className="mx-auto w-full max-w-[1200px] px-6 pt-8 pb-12">
          {snapshot ? (
            <p className="label-mono text-paper/70">
              {snapshot.facilities.length} facilities / {snapshot.medicines.length} medicines / surge 1.00x
            </p>
          ) : null}

          {analysis ? (
            <div className="mt-6">
              <KpiBentoRow kpis={analysis.kpis} />
            </div>
          ) : null}
        </div>
      </section>

      <section className="bg-bone-white">
        <div className="mx-auto w-full max-w-[1200px] px-6 py-10">
          {error ? (
            <p role="alert" className="rounded-card border border-lichen bg-paper p-6 text-body">
              {error}
            </p>
          ) : null}

          {!error && !analysis ? (
            <p role="status" className="label-mono text-graphite">
              Loading forecast…
            </p>
          ) : null}

          {analysis ? (
            <div className="space-y-6">
              <div className="grid gap-6 lg:grid-cols-2">
                <DoiRunwayChart forecasts={analysis.forecasts} />
                <Recommendations analysis={analysis} />
              </div>
              <ForecastTable forecasts={analysis.forecasts} />
            </div>
          ) : null}
        </div>
      </section>
    </>
  );
}
