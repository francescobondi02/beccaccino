import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InstallButton, OfflineNotice } from "@/components/Pwa";

afterEach(() => vi.restoreAllMocks());

describe("PWA controls", () => {
  it("explains manual installation when no browser prompt is available", () => {
    render(<InstallButton />);
    fireEvent.click(screen.getByRole("button", { name: "Installa BECCA" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Aggiungi alla schermata Home");
  });

  it("uses the browser prompt and hides after installation", async () => {
    render(<InstallButton />);
    const prompt = vi.fn().mockResolvedValue(undefined);
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: "accepted" }),
    });
    act(() => { window.dispatchEvent(event); });
    fireEvent.click(screen.getByRole("button", { name: "Installa BECCA" }));
    await act(async () => {});
    expect(prompt).toHaveBeenCalledOnce();
    act(() => { window.dispatchEvent(new Event("appinstalled")); });
    expect(screen.queryByRole("button", { name: "Installa BECCA" })).not.toBeInTheDocument();
  });

  it("shows an honest offline state and clears it on reconnection", () => {
    render(<OfflineNotice />);
    act(() => { window.dispatchEvent(new Event("offline")); });
    expect(screen.getByRole("status")).toHaveTextContent("Per giocare serve una connessione");
    act(() => { window.dispatchEvent(new Event("online")); });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
