import { MotionStudio } from "@/components/motion/MotionStudio";
import "./motion.css";
import "./motion-plus.css";

export const metadata = {
  title: "الاستوديو الحر — Rakan Studios",
  description: "كل الشخصيات والآليات والبيئات والمشاهد الجاهزة في استوديو واحد مفتوح.",
};

export default function MotionStudioPage() {
  return <MotionStudio studioId="free" />;
}
