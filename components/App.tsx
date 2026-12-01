"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/lib/store";
import { Dashboard } from "./Dashboard";
import { Header, type TabId } from "./Header";
import { Ingredients } from "./Ingredients";
import { Recipes } from "./Recipes";
import { Simulation } from "./Simulation";
import { Toast } from "./Toast";

export function App() {
  const { resetData } = useApp();
  const [tab, setTab] = useState<TabId>("ringkasan");
  const [displayTab, setDisplayTab] = useState<TabId>("ringkasan");
  const [animKey, setAnimKey] = useState(0);

  // Scroll to top and trigger tab animation on change
  function handleTabChange(next: TabId) {
    if (next === tab) return;
    setTab(next);
    setDisplayTab(next);
    setAnimKey((k) => k + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  useEffect(() => {
    setDisplayTab(tab);
  }, [tab]);

  return (
    <div className="flex min-h-dvh flex-col">
      <Header active={tab} onChange={handleTabChange} onReset={resetData} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-32 pt-6 sm:px-6 sm:pb-12 sm:pt-8">
        <div key={animKey} className="animate-tab-in">
          {displayTab === "ringkasan" ? (
            <Dashboard
              onOpenSimulation={() => handleTabChange("simulasi")}
              onOpenRecipes={() => handleTabChange("resep")}
            />
          ) : null}
          {displayTab === "bahan" ? <Ingredients /> : null}
          {displayTab === "resep" ? <Recipes /> : null}
          {displayTab === "simulasi" ? <Simulation /> : null}
        </div>
      </main>

      <footer className="hidden px-4 pb-4 sm:block">
        <div className="glass-soft mx-auto flex max-w-6xl flex-col gap-1 rounded-3xl px-6 py-4 text-[11px] leading-4 text-faint sm:flex-row sm:items-center sm:justify-between">
          <p>
            ModalKue — kalkulator HPP untuk home bakery, snack box, dan katering harian.
          </p>
          <p>
            Data disimpan di localStorage peramban ini.
          </p>
        </div>
      </footer>

      <Toast />
    </div>
  );
}
