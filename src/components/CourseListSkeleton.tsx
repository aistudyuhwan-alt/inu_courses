import { CourseSidebar } from '@/components/CourseSidebar'

export function CourseListSkeleton() {
  return (
    <div className="flex h-screen w-full bg-[#f4f4f5] p-3 sm:p-4 text-zinc-900 overflow-hidden font-sans">
      <CourseSidebar selectedDivision="심화교양" selectedArea="과학기술" showAdmin={false} />
      <main className="flex-1 ml-3 sm:ml-4 flex flex-col h-full overflow-hidden">
        {/* 정적 스켈레톤 검색 바 (클라이언트 이벤트 핸들러 불필요) */}
        <div className="bg-white rounded-xl border border-zinc-200/90 shadow-sm p-3 sm:p-4 mb-6">
          <div className="flex flex-col md:flex-row gap-2.5 items-center">
            <div className="w-full md:w-36 h-10 bg-zinc-100 rounded-lg animate-pulse" />
            <div className="w-full md:w-40 h-10 bg-zinc-100 rounded-lg animate-pulse" />
            <div className="w-full md:w-44 h-10 bg-zinc-100 rounded-lg animate-pulse" />
            <div className="relative flex-1 w-full h-10 bg-zinc-100 rounded-lg animate-pulse" />
            <div className="w-full md:w-20 h-10 bg-zinc-200 rounded-lg animate-pulse" />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto pr-2 pb-8 space-y-8">
          {[1, 2, 3].map((sectionIndex) => (
            <div key={sectionIndex} className="space-y-3">
              <div className="h-6 w-36 bg-zinc-200 rounded animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((cardIndex) => (
                  <div
                    key={cardIndex}
                    className="h-64 bg-white rounded-xl border border-zinc-200/90 shadow-sm p-4 flex flex-col justify-between animate-pulse"
                  >
                    <div className="space-y-3">
                      <div className="flex justify-between">
                        <div className="h-5 w-16 bg-zinc-200 rounded" />
                        <div className="h-5 w-12 bg-zinc-200 rounded" />
                      </div>
                      <div className="h-6 w-3/4 bg-zinc-200 rounded" />
                      <div className="h-4 w-1/2 bg-zinc-200 rounded" />
                    </div>
                    <div className="h-10 w-full bg-zinc-200 rounded-lg" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
