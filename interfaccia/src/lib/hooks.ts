import { useSyncExternalStore } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@clerk/react";
import { toast } from "sonner";
import { apiGet, apiPost, errorMessage } from "./api";
import type { Bulletin, GameState, League, Me, PoliticianDetail, PoliticianList, RulesOut, Squad } from "./types";

const DESKTOP_MQ = "(min-width: 1024px)";
/** True on desktop-width screens (Tailwind `lg`); drives layout choices that CSS alone can't (e.g. sheet side). */
export function useIsDesktop() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(DESKTOP_MQ);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(DESKTOP_MQ).matches,
    () => false,
  );
}

export function useGameState() {
  return useQuery({
    queryKey: ["state"],
    queryFn: () => apiGet<GameState>("/state"),
    refetchInterval: (q) => (q.state.data?.job?.running || !q.state.data?.bootstrapped ? 3000 : 30000),
  });
}

export function useRules() {
  return useQuery({ queryKey: ["rules"], queryFn: () => apiGet<RulesOut>("/rules"), staleTime: Infinity });
}

export function useBulletin() {
  return useQuery({ queryKey: ["bulletin"], queryFn: () => apiGet<Bulletin>("/bulletin") });
}

export function useMe() {
  const { isSignedIn } = useAuth();
  return useQuery({ queryKey: ["me"], queryFn: () => apiGet<Me>("/me"), enabled: !!isSignedIn });
}

export function useSquad(enabled = true) {
  const { isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["squad"],
    queryFn: () => apiGet<Squad>("/squad/me"),
    enabled: !!isSignedIn && enabled,
    retry: false,
  });
}

export function usePoliticians(params: Record<string, string | number | undefined>, enabled = true) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== "") qs.set(k, String(v));
  });
  return useQuery({
    queryKey: ["politicians", qs.toString()],
    queryFn: () => apiGet<PoliticianList>(`/politicians?${qs.toString()}`),
    placeholderData: (prev) => prev,
    enabled,
  });
}

export function usePolitician(id: string | null) {
  return useQuery({
    queryKey: ["politician", id],
    queryFn: () => apiGet<PoliticianDetail>(`/politicians/${id}`),
    enabled: !!id,
  });
}

export function useLeagues() {
  const { isSignedIn } = useAuth();
  return useQuery({ queryKey: ["leagues"], queryFn: () => apiGet<League[]>("/leagues"), enabled: !!isSignedIn });
}

/** Squad mutation (buy/sell/captain/swap/autocomplete/wildcard): writes the returned squad into the cache. */
export function useSquadAction<B>(path: string, success?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: B) => apiPost<Squad>(path, body),
    onSuccess: (squad) => {
      qc.setQueryData(["squad"], squad);
      qc.invalidateQueries({ queryKey: ["politicians"] });
      qc.invalidateQueries({ queryKey: ["me"] });
      qc.invalidateQueries({ queryKey: ["leagues"] });
      if (success) toast.success(success);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
}
