import { LessonClient } from "@/components/courses/lesson-client";

type PageProps = {
  params: Promise<{ lessonId: string }>;
};

export default async function LessonPage({ params }: PageProps) {
  const { lessonId } = await params;
  return <LessonClient lessonId={lessonId} />;
}
