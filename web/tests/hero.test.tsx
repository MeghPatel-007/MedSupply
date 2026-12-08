import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HeroLanding } from "@/components/hero/hero-landing";

describe("hero landing", () => {
  it("links staff to the login and offers the workspace CTA", () => {
    render(<HeroLanding />);

    expect(
      screen.getByRole("heading", { level: 1, name: /predict the stockout/i }),
    ).toBeVisible();

    const login = screen.getByRole("link", { name: /staff login/i });
    expect(login).toHaveAttribute("href", "/login");

    const cta = screen.getByRole("link", { name: /enter workspace/i });
    expect(cta).toHaveAttribute("href", "/dashboard");
    expect(within(cta).getByTestId("cta-arrow")).toHaveClass("size-10");
  });

  it("describes the four platform capabilities", () => {
    render(<HeroLanding />);

    const capabilities = screen.getByRole("list", { name: /platform capabilities/i });
    expect(within(capabilities).getAllByRole("listitem")).toHaveLength(4);
  });
});
