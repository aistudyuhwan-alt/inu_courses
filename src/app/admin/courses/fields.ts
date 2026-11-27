export const courseFields = [
  { name: '순번', numeric: true },
  { name: '교과목명' },
  { name: '교과목명(영문)' },
  { name: '담당교수' },
  { name: '학수번호' },
  { name: '이수구분' },
  { name: '이수영역' },
  { name: '학점', numeric: true },
  { name: '수강가격', numeric: true },
  { name: '단가', numeric: true },
  { name: '정원', numeric: true },
  { name: '강의실' },
  { name: '시간표(교시)' },
  { name: '시간표(시간)' },
  { name: '교시유형' },
  { name: '시수', numeric: true },
  { name: '이론', numeric: true },
  { name: '실습', numeric: true },
  { name: '수업구분' },
  { name: '수업유형' },
  { name: '성적평가' },
  { name: '원어강의' },
] as const

type Field = typeof courseFields[number]
export type CourseRow = { [F in Field as F['name']]: F extends { numeric: true } ? number | null : string | null } & { 순번: number }
export type CourseReferences = { cart: number; orders: number }
export const coursePageSize = 20
