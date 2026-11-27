import { Suspense } from 'react'
import { CourseListLoader } from '@/components/CourseListLoader'
import { CourseListSkeleton } from '@/components/CourseListSkeleton'

export default function Home() {
  return (
    <Suspense fallback={<CourseListSkeleton />}>
      <CourseListLoader />
    </Suspense>
  )
}
