import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import InstallGuide from "@/components/install/InstallGuide";
import InstallBubble from "@/components/install/InstallBubble";
import InstallCard from "@/components/install/InstallCard";
import {
  INSTALL_BUBBLE_KEY,
  INSTALL_GUIDE_KEY,
  detectMacBrowser,
  detectPlatform,
  isFirefoxDesktop,
  openInstallGuide,
} from "@/lib/installGuide";

const renderAt = (path = "/") =>
  render(<MemoryRouter initialEntries={[path]}><InstallGuide /></MemoryRouter>);

const elapse = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("InstallGuide", () => {
  it("opens on the first visit to the landing page, then never again once closed", () => {
    const first = renderAt();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    elapse(1500);
    expect(screen.getByRole("dialog")).toHaveTextContent("PORTA BECCA");

    fireEvent.click(screen.getByRole("button", { name: "Ho capito" }));
    expect(localStorage.getItem(INSTALL_GUIDE_KEY)).not.toBeNull();
    first.unmount();

    renderAt();
    elapse(3000);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("does not interrupt other pages or an installed app", () => {
    renderAt("/lobby");
    elapse(3000);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("standalone"), addEventListener() {}, removeEventListener() {} }));
    renderAt();
    elapse(3000);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("can be reopened from the menu even after it was dismissed", () => {
    localStorage.setItem(INSTALL_GUIDE_KEY, "1");
    renderAt();
    elapse(3000);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    act(() => openInstallGuide());
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("explains each step and switches platform", () => {
    renderAt();
    act(() => openInstallGuide());

    fireEvent.click(screen.getByRole("button", { name: "iPhone" }));
    fireEvent.click(screen.getByRole("button", { name: /Tocca Condividi/ }));
    expect(screen.getByRole("button", { name: /Tocca Condividi/ })).toHaveAttribute("aria-current", "step");

    fireEvent.click(screen.getByRole("button", { name: "Android" }));
    expect(screen.getByRole("button", { name: /Apri il menu di Chrome/ })).toHaveAttribute("aria-current", "step");

    fireEvent.click(screen.getByRole("button", { name: "Windows" }));
    expect(screen.getByRole("button", { name: /Clicca l'icona Installa/ })).toBeInTheDocument();
  });

  it("gives macOS a Safari flow and a Chrome or Edge flow", () => {
    renderAt();
    act(() => openInstallGuide());
    fireEvent.click(screen.getByRole("button", { name: "macOS" }));

    fireEvent.click(screen.getByRole("button", { name: "Safari" }));
    expect(screen.getByRole("button", { name: /Scegli Aggiungi al Dock/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Chrome o Edge" }));
    expect(screen.queryByRole("button", { name: /Aggiungi al Dock/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Clicca l'icona Installa/ })).toBeInTheDocument();
  });

  it("installs with the browser prompt when one is available", async () => {
    renderAt();
    act(() => openInstallGuide());
    expect(screen.queryByRole("button", { name: /Installa ora/ })).not.toBeInTheDocument();

    const prompt = vi.fn().mockResolvedValue(undefined);
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: "accepted" }),
    });
    act(() => { window.dispatchEvent(event); });

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Installa ora/ })); });
    expect(prompt).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("install reminders", () => {
  const bubble = (path = "/") =>
    render(<MemoryRouter initialEntries={[path]}><InstallBubble /></MemoryRouter>);

  it("shows the bubble only after the guide was seen, and not while playing", () => {
    const first = bubble();
    expect(screen.queryByTestId("install-bubble")).not.toBeInTheDocument();
    first.unmount();

    localStorage.setItem(INSTALL_GUIDE_KEY, "1");
    bubble("/lobby");
    expect(screen.getByTestId("install-bubble")).toBeInTheDocument();
  });

  it("stays off the table and can be hidden for good", () => {
    localStorage.setItem(INSTALL_GUIDE_KEY, "1");
    const table = bubble("/game/ABC123");
    expect(screen.queryByTestId("install-bubble")).not.toBeInTheDocument();
    table.unmount();

    bubble();
    fireEvent.click(screen.getByRole("button", { name: /Nascondi il promemoria/ }));
    expect(screen.queryByTestId("install-bubble")).not.toBeInTheDocument();
    expect(localStorage.getItem(INSTALL_BUBBLE_KEY)).not.toBeNull();
  });

  it("opens the guide from the bubble and from the profile card", () => {
    localStorage.setItem(INSTALL_GUIDE_KEY, "1");
    render(
      <MemoryRouter>
        <InstallGuide />
        <InstallBubble />
        <InstallCard />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Installa BECCA sulla Home" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ho capito" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Guarda come si fa/ }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("hides the profile card inside the installed app", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("standalone"), addEventListener() {}, removeEventListener() {} }));
    render(<InstallCard />);
    expect(screen.queryByTestId("install-card")).not.toBeInTheDocument();
  });
});

describe("detectPlatform", () => {
  it.each([
    ["iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", "iPhone", 5, "ios"],
    ["iPadOS posing as a Mac", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", 5, "ios"],
    ["a real Mac", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", 0, "mac"],
    ["Android", "Mozilla/5.0 (Linux; Android 14; Pixel 8)", "Linux armv8l", 5, "android"],
    ["Windows", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36", "Win32", 0, "windows"],
  ] as const)("%s", (_name, userAgent, platform, maxTouchPoints, expected) => {
    expect(detectPlatform({ userAgent, platform, maxTouchPoints })).toBe(expected);
  });

  it("tells Safari from Chrome and Edge on a Mac, and spots Firefox", () => {
    const safari = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15";
    const chrome = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/130.0 Safari/537.36";
    const edge = `${chrome} Edg/130.0`;
    expect([safari, chrome, edge].map(detectMacBrowser)).toEqual(["safari", "chromium", "chromium"]);
    expect(isFirefoxDesktop("Mozilla/5.0 (Windows NT 10.0; rv:130.0) Gecko/20100101 Firefox/130.0")).toBe(true);
    expect(isFirefoxDesktop("Mozilla/5.0 (Android 14; Mobile; rv:130.0) Gecko/130.0 Firefox/130.0")).toBe(false);
  });
});
