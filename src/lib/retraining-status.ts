export function getRetrainingPollInterval(status?: string): number | false {
  return status === "completed" || status === "failed" ? false : 1500;
}
