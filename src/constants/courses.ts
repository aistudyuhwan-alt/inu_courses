export interface CourseCategory {
  id: string
  division: string
  areas: string[]
}

/**
 * courses 테이블의 '이수구분' 및 '이수영역' 고유값 정적 데이터
 * (테이블 데이터가 불변하므로 매번 DB를 조회하지 않고 정적 상수로 관리)
 */
export const COURSE_CATEGORIES: CourseCategory[] = [
  {
    id: 'deep',
    division: '심화교양',
    areas: [
      '과학기술',
      '사회',
      '예술체육',
      '외국어',
      '인문',
    ],
  },
  {
    id: 'core',
    division: '핵심교양',
    areas: [
      '(핵심)INU세미나',
      '(핵심)과학기술',
      '(핵심)사회',
      '(핵심)예술체육',
      '(핵심)외국어',
      '(핵심)인문',
    ],
  },
  {
    id: 'basic',
    division: '기초교양',
    areas: [
      '학문의기초',
    ],
  },
]
