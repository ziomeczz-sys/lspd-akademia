export type RoleName = "Owner" | "Administrator" | "Instruktor" | "Użytkownik";

export type SessionUser = {
  id: string;
  login: string;
  displayName: string;
  role: RoleName;
};

export type Course = {
  id: string;
  slug: string;
  title: string;
  description: string;
  level: "BASIC" | "BASIC+";
  accent: string;
  sourceFile: string;
  lessonsCount?: number;
  flashcardsCount?: number;
  quizzesCount?: number;
  progress?: number;
};

export type Lesson = {
  id: string;
  courseId: string;
  courseSlug?: string;
  courseTitle?: string;
  title: string;
  slug: string;
  orderIndex: number;
  content: string;
  highlights: string[];
  remember: string[];
  summary: string;
  subsections: Array<{ title: string; body: string }>;
  estimatedMinutes: number;
  completed?: boolean;
};

export type Flashcard = {
  id: string;
  courseId: string;
  lessonId: string | null;
  courseTitle?: string;
  lessonTitle?: string;
  front: string;
  back: string;
  difficulty: number;
  tags: string[];
};

export type QuestionType = "abcd" | "true_false" | "multiple";

export type Answer = {
  id: string;
  body: string;
  isCorrect?: boolean;
};

export type Question = {
  id: string;
  prompt: string;
  type: QuestionType;
  explanation: string;
  answers: Answer[];
};

export type Quiz = {
  id: string;
  courseId: string;
  lessonId: string | null;
  title: string;
  description: string;
  courseTitle?: string;
  questions: Question[];
};

export type DashboardData = {
  courses: Course[];
  lastLessons: Lesson[];
  quizzesSolved: number;
  flashcardsCount: number;
  averageScore: number;
  studyTimeSeconds: number;
  continueLesson: Lesson | null;
};

export type ExamQuestion = Omit<Question, "answers"> & {
  answers: Array<Omit<Answer, "isCorrect">>;
};

export type AttemptResult = {
  score: number;
  correctCount: number;
  totalQuestions: number;
  durationSeconds: number;
  answerResults?: Record<
    string,
    {
      selectedIds: string[];
      correctIds: string[];
    }
  >;
  wrongAnswers: Array<{
    question: string;
    selected: string[];
    correct: string[];
    explanation: string;
  }>;
  recommendations: string[];
};

export type PlatformStats = {
  accuracy: Array<{ label: string; value: number }>;
  studyTime: Array<{ label: string; minutes: number }>;
  completedLessons: Array<{ label: string; completed: number }>;
  difficultSections: Array<{ label: string; score: number }>;
};
