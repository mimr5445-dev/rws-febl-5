import { StudioShell } from "@/components/studio-shell";
import Link from "next/link";
export default function Classic() {
  return (
    <>
      <Link className="classic-back" href="/studio">
        العودة إلى استوديو 2.0 ←
      </Link>
      <StudioShell />
    </>
  );
}
