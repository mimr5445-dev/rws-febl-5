import Link from "next/link";

export default function NotFound() {
  return (
    <main className="room-body">
      <p className="eyebrow">لا يوجد هذا الباب</p>
      <h1>الصفحة ليست فصلاً في الغرفة</h1>
      <p className="lede">ارجع إلى الفهرس. لا تخترع مساراً غير مكتوب.</p>
      <Link className="btn btn-solid" href="/">
        البداية
      </Link>
    </main>
  );
}
