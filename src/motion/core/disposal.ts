/**
 * تحرير ذاكرة كرت الرسوم عند إزالة جهة تمثيل من المشهد.
 *
 * قبل هذا الملف كان `clearStage` يزيل المجموعة من المشهد فقط. الهندسة والخامات
 * تبقى في ذاكرة GPU، فتبدأ كل شخصية أو آلية أو جسم جديد على الهاتف بتراكم
 * لا يُحرَّر. الآن تُحرَّر عند الإزالة.
 *
 * الاستثناء المهم: أي عقدة جاءت من ملف المستخدم عبر `cloneModel` تحمل
 * `userData.sharedAsset === true`، لأن هندستها وخاماتها مشتركة مع النسخة
 * المحفوظة في الذاكرة (كي لا يُقرأ الملف مرتين). تحريرها يكسر الملف الحي.
 */
import type * as THREE from "three";

/**
 * يزيل الكائن من أبيه ويحرّر هندسته وخاماته.
 * يعيد عدد العقد التي حُرِّرت (للتشخيص في السجل).
 */
export function disposeActor3D(root: THREE.Object3D): number {
  root.removeFromParent();
  let released = 0;

  const walk = (node: THREE.Object3D) => {
    if (node.userData?.sharedAsset) return;
    const mesh = node as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
      const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(material)) for (const mat of material) mat.dispose();
      else material?.dispose();
      released++;
    }
    const sprite = node as THREE.Sprite;
    if (sprite.isSprite) {
      sprite.material?.dispose();
      released++;
    }
    for (const child of node.children) walk(child);
  };

  walk(root);
  return released;
}
