import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import LandingPage from "@/app/(marketing)/page";
import { CalibrationReliabilityChart } from "@/components/charts/CalibrationChart";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/",
  useParams: () => ({ id: "test-id" }),
}));

describe("TrustChain AI Frontend Tests", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders redesigned landing page with 3D hero fallback, tagline, and CTAs", () => {
    render(<LandingPage />);
    expect(screen.getByText(/Every Decision\./i)).toBeInTheDocument();
    expect(screen.getByText(/Verified by Evidence\./i)).toBeInTheDocument();
    expect(screen.getByText(/NO DECISION WITHOUT EVIDENCE/i)).toBeInTheDocument();
    expect(screen.getByText(/Explore Live Demo/i)).toBeInTheDocument();
    expect(screen.getByText(/LIMITATIONS & RESPONSIBLE AI STATEMENT/i)).toBeInTheDocument();
  });

  it("withholds reliability curve when sample size is insufficient", () => {
    render(
      <CalibrationReliabilityChart
        report={{
          sample_size: 1,
          simulated_sample_count: 1,
          minimum_required_samples: 30,
          preliminary_threshold_samples: 10,
          calibration_status: "INSUFFICIENT_DATA",
          statistically_supported: false,
          discrepancy_count: 0,
          agreement_rate: null,
          brier_score: null,
          expected_calibration_error: null,
          reliability_bins: [],
          predicted_vs_observed: [],
          limitation_notice: "Only 1 labelled outcome recorded.",
        }}
      />
    );
    expect(screen.getByText(/Reliability Curve Withheld/i)).toBeInTheDocument();
    expect(screen.getByText(/Only 1 labelled outcome recorded/i)).toBeInTheDocument();
  });
});
