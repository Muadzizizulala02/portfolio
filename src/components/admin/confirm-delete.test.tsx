// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConfirmDelete } from "./confirm-delete";

const onConfirm = vi.fn();

function renderControl(props: { pending?: boolean; triggerText?: string } = {}) {
  return render(
    <ConfirmDelete
      subject="thing"
      className="x"
      pending={props.pending ?? false}
      triggerText={props.triggerText}
      onConfirm={onConfirm}
    />,
  );
}

describe("ConfirmDelete", () => {
  afterEach(() => {
    cleanup();
    onConfirm.mockReset();
  });

  it("moves focus to Keep, the safe choice, when asking to confirm", () => {
    renderControl();
    fireEvent.click(screen.getByRole("button", { name: "Delete thing" }));

    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Keep thing" }));
  });

  it("labels the first button with the given text but names it by subject", () => {
    renderControl({ triggerText: "Delete thing now" });

    expect(screen.getByRole("button", { name: "Delete thing" }).textContent).toBe(
      "Delete thing now",
    );
  });

  it("disables the destructive buttons while a delete is pending", () => {
    renderControl({ pending: true });
    expect(
      (screen.getByRole("button", { name: "Delete thing" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});
