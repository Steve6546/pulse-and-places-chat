import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  cleanup();
  window.localStorage.removeItem("nexus.language");
});

describe("Language context across route module loads", () => {
  it("shares the provider with a separately evaluated route consumer", async () => {
    const { I18nProvider } = await import("@/lib/i18n");
    vi.resetModules();
    const { useI18n } = await import("@/lib/i18n");

    function RouteConsumer() {
      const { t, setLanguage } = useI18n();
      return <button onClick={() => setLanguage("en")}>{t("Home")}</button>;
    }

    render(
      <I18nProvider>
        <RouteConsumer />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "الرئيسية" }));
    expect(screen.getByRole("button", { name: "Home" })).toBeInTheDocument();
    expect(document.documentElement.dir).toBe("ltr");
  });
});
