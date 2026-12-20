"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export function RetrainButton() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => api.runRetraining(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["retraining"] });
      window.location.reload();
    }
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "flex-start" }}>
      <button className="button" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
        {mutation.isPending ? "Training model..." : "Trigger retraining"}
      </button>
      {mutation.error ? (
        <span style={{ color: "var(--ember)", fontSize: 13, fontWeight: "bold" }}>
          Error: {(mutation.error as Error).message}
        </span>
      ) : null}
    </div>
  );
}
