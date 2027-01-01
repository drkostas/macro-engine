import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SetupClient } from "@/app/setup/setup-client";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

describe("SetupClient", () => {
  it("says how to switch Garmin on, and offers no sign-in, while it is off", () => {
    render(<SetupClient garminEnabled={false} />);
    expect(screen.getByText("GARMIN_AUTH_PROXY_URL")).toBeDefined();
    expect(screen.queryByRole("link", { name: "Sign in to Garmin" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Connect Garmin" })).toBeNull();
    expect(screen.getByRole("link", { name: /Skip for now/ }).getAttribute("href")).toBe("/dashboard");
  });

  it("has both steps while it is on", () => {
    render(<SetupClient garminEnabled />);
    expect(screen.getByRole("link", { name: "Sign in to Garmin" }).getAttribute("href")).toMatch(/^https:\/\/sso\.garmin\.com\//);
    expect(screen.getByRole("button", { name: "Connect Garmin" })).toBeDefined();
  });
});
