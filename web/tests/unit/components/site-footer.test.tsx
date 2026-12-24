import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const at = vi.hoisted(() => ({ path: "/dashboard" }));
vi.mock("next/navigation", () => ({ usePathname: () => at.path }));

import { SiteFooter } from "@/components/site-footer";

describe("SiteFooter", () => {
  beforeEach(() => {
    at.path = "/dashboard";
  });

  it("links to soma, the project this one is part of", () => {
    render(<SiteFooter />);
    expect(screen.getByRole("link", { name: "part of soma" })).toHaveAttribute(
      "href",
      "https://github.com/drkostas/soma",
    );
    expect(screen.getByText("a self-hosted dashboard for Garmin, Hevy and Strava data")).toBeInTheDocument();
  });

  it.each(["/login", "/onboard", "/setup"])("leaves %s alone, which fills the screen", (path) => {
    at.path = path;
    const { container } = render(<SiteFooter />);
    expect(container).toBeEmptyDOMElement();
  });
});
