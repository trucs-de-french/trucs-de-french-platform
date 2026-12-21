// Групування сусідніх CE task_groups в одну картку вправи (задача "refine
// the student DELF CE exercise block" — п.1): новий кластер починається на
// КОЖНІЙ групі з маркером вправи ([[exercice]] — exercise.n != null у
// parseCeBlockText); кожна наступна група БЕЗ маркера приєднується до
// попереднього кластера, поки не трапиться наступна група З маркером.
// Група без маркера, що не має попереднього кластера (перша в списку),
// рендериться як кластер з одного елемента — той самий вигляд, що "сама
// по собі", без додаткової логіки.
//
// Чисто, без побічних ефектів — caller сам вирішує, що саме T несе
// (ParsedCeBlock) і як рендерити результат.
export type CeExerciseClusterInput = { id: string; hasExerciseMarker: boolean };

export function groupCeExercises<T extends CeExerciseClusterInput>(groups: T[]): T[][] {
  const clusters: T[][] = [];
  for (const group of groups) {
    if (group.hasExerciseMarker || clusters.length === 0) {
      clusters.push([group]);
    } else {
      clusters[clusters.length - 1].push(group);
    }
  }
  return clusters;
}
