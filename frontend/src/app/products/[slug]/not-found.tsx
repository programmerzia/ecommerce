import { StoreShell } from "@/components/layout/StoreShell";
import { NotFoundPanel } from "@/components/common/NotFoundPanel";

export default function ProductNotFound() {
  return (
    <StoreShell>
      <NotFoundPanel kind="product" />
    </StoreShell>
  );
}
