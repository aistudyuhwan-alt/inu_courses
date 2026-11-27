import 'server-only'

import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { Course } from '@/types/course'

// 배열을 무작위로 섞는 헬퍼 함수 (Fisher-Yates)
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return shuffled
}

// 서버 컴포넌트 데이터 페칭용 클라이언트
// SUPABASE_SERVICE_ROLE_KEY가 있으면 RLS 제약 없이 안정적으로 데이터를 가져옵니다.
function getCoursesDbClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!

  return createSupabaseClient(supabaseUrl, supabaseKey)
}

export async function getAllCourses(): Promise<Course[]> {
  const supabase = getCoursesDbClient()
  const { data, error } = await supabase.from('courses').select('*')
  if (error || !data) {
    console.error('Error fetching courses:', error)
    return []
  }
  return data as Course[]
}

export async function getRandomCoursesBySections() {
  const allCourses = await getAllCourses()

  // 이수구분별 필터링
  const basicPool = allCourses.filter((c) => c.이수구분 === '기초교양')
  const corePool = allCourses.filter((c) => c.이수구분 === '핵심교양')
  const deepPool = allCourses.filter((c) => c.이수구분 === '심화교양')

  // 무작위로 8개씩 (4개씩 2줄 = 8개)
  const basicCourses = shuffleArray(basicPool).slice(0, 8)
  const coreCourses = shuffleArray(corePool).slice(0, 8)
  const deepCourses = shuffleArray(deepPool).slice(0, 8)

  return {
    allCourses,
    basicCourses,
    coreCourses,
    deepCourses,
  }
}
