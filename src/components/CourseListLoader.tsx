import { getRandomCoursesBySections } from '@/lib/courses'
import { CourseMainClient } from '@/components/CourseMainClient'

export async function CourseListLoader() {
  const { allCourses, basicCourses, coreCourses, deepCourses } =
    await getRandomCoursesBySections()

  return (
    <CourseMainClient
      initialAllCourses={allCourses}
      initialBasicCourses={basicCourses}
      initialCoreCourses={coreCourses}
      initialDeepCourses={deepCourses}
    />
  )
}
