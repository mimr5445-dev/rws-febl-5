import { notFound } from "next/navigation";
import { MotionStudio } from "@/components/motion/MotionStudio";
import { STUDIO_ORDER, STUDIOS, type StudioId } from "@/motion/studios";
import "../../motion/motion.css";
import "../../motion/motion-plus.css";

export function generateStaticParams() {
  return STUDIO_ORDER.map((id) => ({ id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const studio = Object.hasOwn(STUDIOS, id) ? STUDIOS[id as StudioId] : null;
  return {
    title: studio ? `${studio.name} — Rakan Studios` : "Rakan Studios",
    description: studio?.desc,
  };
}

export default async function StudioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!Object.hasOwn(STUDIOS, id)) notFound();
  return <MotionStudio studioId={id as StudioId} />;
}
