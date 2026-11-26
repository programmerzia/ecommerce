import { StoreShell } from "@/components/layout/StoreShell";
import { NotFoundPanel } from "@/components/common/NotFoundPanel";

/** An unknown category on /products?category=... */
export default function CategoryNotFound() {
  return (
    <StoreShell>
      <NotFoundPanel kind="category" />
    </StoreShell>
  );
}
