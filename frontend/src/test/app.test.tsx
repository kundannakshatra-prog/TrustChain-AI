import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import LandingPage from "@/app/(marketing)/page";
import LoginPage from "@/app/login/page";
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

  it("renders landing page with core TrustChain principles and CTAs", () => {
    render(<LandingPage />);
    expect(screen.getByText(/Every AI-assisted decision/i)).toBeInTheDocument();
    expect(screen.getByText(/NO DECISION WITHOUT EVIDENCE/i)).toBeInTheDocument();
    expect(screen.getByText(/Explore Live Backend Demo/i)).toBeInTheDocument();
    expect(screen.getByText(/Limitations & Responsible AI Statement/i)).toBeInTheDocument();
  });

  it("validates login form and supports demo autofill", async () => {
    render(<LoginPage />);
    const autofill = screen.getByText("Autofill");
    fireEvent.click(autofill);

    const emailInput = screen.getByLabelText(/Work Email/i) as HTMLInputElement;
    const passwordInput = screen.getByLabelText(/Password/i) as HTMLInputElement;
    expect(emailInput.value).toBe("analyst@trustchain.demo");
    expect(passwordInput.value).toBe("TrustChainDemo2026!");
  });

  it("displays API error cleanly when login fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { message: "Invalid email or password", code: "HTTP_401" } }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(<LoginPage />);
    fireEvent.click(screen.getByText("Autofill"));
    fireEvent.click(screen.getByRole("button", { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByText(/Invalid email or password/i)).toBeInTheDocument();
    });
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
