import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OnboardingTour } from "@/components/onboarding-tour";

const STORAGE_KEY = "me_tour_done";

// The tour opens 500 ms after mount. Fake timers move the clock past that
// instead of the test waiting for it, and shouldAdvanceTime lets the timers
// inside a click (the scroll settle) run without being driven by hand.
const openDelay = () => act(() => vi.advanceTimersByTime(600));
const setupUser = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

describe("OnboardingTour", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    localStorage.removeItem(STORAGE_KEY);
  });
  afterEach(() => {
    vi.useRealTimers();
    localStorage.removeItem(STORAGE_KEY);
  });

  it("renders when flag is unset", async () => {
    render(<OnboardingTour />);
    await openDelay();
    expect(screen.getByRole("dialog", { name: "Onboarding tour" })).toBeInTheDocument();
    expect(screen.getByText(/Step 1 of/)).toBeInTheDocument();
  });

  it("does not render when flag is set", async () => {
    localStorage.setItem(STORAGE_KEY, "1");
    render(<OnboardingTour />);
    await openDelay();
    expect(screen.queryByRole("dialog", { name: "Onboarding tour" })).not.toBeInTheDocument();
  });

  it("writes flag and closes on Skip", async () => {
    const user = setupUser();
    render(<OnboardingTour />);
    await openDelay();
    await user.click(screen.getByText("Skip"));
    expect(localStorage.getItem(STORAGE_KEY)).toBe("1");
    expect(screen.queryByRole("dialog", { name: "Onboarding tour" })).not.toBeInTheDocument();
  });

  it("writes flag and closes after clicking Finish on last step", async () => {
    const user = setupUser();
    render(<OnboardingTour />);
    await openDelay();
    // 6 steps total: 5 Nexts land on the last step, then Finish.
    for (let i = 0; i < 5; i++) {
      await user.click(screen.getByText(/Next/));
    }
    await user.click(screen.getByText("Finish"));
    expect(localStorage.getItem(STORAGE_KEY)).toBe("1");
    expect(screen.queryByRole("dialog", { name: "Onboarding tour" })).not.toBeInTheDocument();
  });

  it("advances through all 6 steps", async () => {
    const user = setupUser();
    render(<OnboardingTour />);
    await openDelay();
    expect(screen.getByText("Step 1 of 6")).toBeInTheDocument();
    for (let i = 1; i <= 5; i++) {
      await user.click(screen.getByText(/Next/));
      expect(screen.getByText(`Step ${i + 1} of 6`)).toBeInTheDocument();
    }
  });

  it("Back button is disabled on first step", async () => {
    render(<OnboardingTour />);
    await openDelay();
    const back = screen.getByText(/Back/);
    expect(back).toBeDisabled();
  });
});
