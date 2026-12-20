import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="grid" style={{ gap: 16 }}>
      <Skeleton height={80} />
      <div className="grid cols-4">
        <Skeleton height={100} />
        <Skeleton height={100} />
        <Skeleton height={100} />
        <Skeleton height={100} />
      </div>
    </div>
  );
}
