import { StoreShell } from "@/components/layout/StoreShell";
import { NotFoundPanel } from "@/components/common/NotFoundPanel";

export default function NotFound() {
  return (
    <StoreShell>
      <NotFoundPanel kind="page" />
    </StoreShell>
  );
}
