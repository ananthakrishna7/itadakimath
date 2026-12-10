import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, type ReactNode } from "react";
import type { Me } from "@itadakimath/contracts";
import { ApiError, get } from "./api.js";

const Ctx = createContext<{ me: Me | null; refresh: () => Promise<void> } | null>(null);

export function SessionProvider({ children, fallback }: { children: (me: Me | null) => ReactNode; fallback: ReactNode }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      try {
        return await get<Me>("/me");
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 60_000,
  });
  if (q.isPending) return <>{fallback}</>;
  const me = q.data ?? null;
  return <Ctx.Provider value={{ me, refresh: () => qc.invalidateQueries({ queryKey: ["me"] }) }}>{children(me)}</Ctx.Provider>;
}

export function useSession() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSession outside SessionProvider");
  return v;
}
