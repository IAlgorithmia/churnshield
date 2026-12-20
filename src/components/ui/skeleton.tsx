export function Skeleton({ height = 20, width = "100%" }: { height?: number; width?: string | number }) {
  return (
    <div
      className="skeleton"
      style={{
        height,
        width,
        borderRadius: 12,
        background: "linear-gradient(90deg, rgba(255,255,255,0.2) 25%, rgba(255,255,255,0.5) 50%, rgba(255,255,255,0.2) 75%)",
        backgroundSize: "200% 100%",
        animation: "shimmer 1.2s infinite"
      }}
    />
  );
}
