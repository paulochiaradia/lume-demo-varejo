import { useEffect, useState } from "react";
import type { DashboardPayload } from "../types/dashboard";

interface DashboardState {
  data: DashboardPayload | null;
  loading: boolean;
  error: string | null;
}

export function useDashboardData(): DashboardState {
  const [state, setState] = useState<DashboardState>({
    data: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    const controller = new AbortController();

    async function fetchDashboard() {
      try {
        const response = await fetch("/data/dashboard.json", {
          signal: controller.signal,
          cache: "no-cache",
        });
        if (!response.ok) {
          throw new Error(`Erro HTTP ${response.status} ao carregar dados.`);
        }
        const json = (await response.json()) as DashboardPayload;
        setState({ data: json, loading: false, error: null });
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setState({
          data: null,
          loading: false,
          error:
            err instanceof Error
              ? err.message
              : "Falha inesperada ao carregar o painel.",
        });
      }
    }

    fetchDashboard();
    return () => controller.abort();
  }, []);

  return state;
}