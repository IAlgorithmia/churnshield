import { Skeleton } from "@/components/ui/skeleton";

export default function CustomersLoading() {
  return (
    <div className="grid" style={{ gap: 16 }}>
      <Skeleton height={60} />
      <Skeleton height={300} />
    </div>
  );
}
