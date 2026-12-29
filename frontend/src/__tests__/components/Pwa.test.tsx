import { act, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { OfflineNotice } from "@/components/Pwa";

describe("PWA controls", () => {
  it("shows an honest offline state and clears it on reconnection", () => {
    render(<OfflineNotice />);
    act(() => { window.dispatchEvent(new Event("offline")); });
    expect(screen.getByRole("status")).toHaveTextContent("Per giocare serve una connessione");
    act(() => { window.dispatchEvent(new Event("online")); });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
