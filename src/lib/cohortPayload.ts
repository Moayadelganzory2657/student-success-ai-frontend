import type { CohortStudentItem } from "../types/api";

/** Best available raw feature payload for a cohort student: the original
 *  sheet/manual record when kept, else scored features, else the minimal
 *  fields the profile knows (backend fills defaults for the rest). */
export function studentPayload(student: CohortStudentItem): Record<string, unknown> {
  if (student.raw_payload && Object.keys(student.raw_payload).length > 1) {
    return { ...student.raw_payload, student_id: student.student_id };
  }
  if (student.features && Object.keys(student.features).length > 0) {
    return { ...student.features, student_id: student.student_id };
  }
  const payload: Record<string, unknown> = {
    student_id: student.student_id,
    subject: student.subject || "Math",
  };
  if (student.G1 !== null && student.G1 !== undefined) payload.G1 = student.G1;
  if (student.G2 !== null && student.G2 !== undefined) payload.G2 = student.G2;
  if (student.absences !== null && student.absences !== undefined)
    payload.absences = student.absences;
  if (student.failures !== null && student.failures !== undefined)
    payload.failures = student.failures;
  if (student.studytime !== null && student.studytime !== undefined)
    payload.studytime = student.studytime;
  return payload;
}

export function cohortPayloads(
  students: CohortStudentItem[]
): Record<string, unknown>[] {
  return students.map(studentPayload);
}
