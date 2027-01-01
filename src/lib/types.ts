export type OptionIndex = 0 | 1 | 2 | 3;
export type QuestionType = 'mcq' | 'written';
export type ExamDirection = 'rtl' | 'ltr';

export interface Question {
  id: string;
  type?: QuestionType;
  section?: string;
  marks?: number;
  code?: string;
  text: string;
  options?: [string, string, string, string];
  correctIndex?: OptionIndex;
  solution: string;
}

export interface PublicQuestion {
  id: string;
  type?: QuestionType;
  section?: string;
  marks?: number;
  code?: string;
  text: string;
  options?: [string, string, string, string];
}

export interface Exam {
  id: string;
  slug: string;
  title: string;
  description: string;
  direction?: ExamDirection;
  durationMinutes: number;
  isActive: boolean;
  showSolutions: boolean;
  createdAt: string;
  updatedAt: string;
  questions: Question[];
}

export interface PublicExamSummary {
  id: string;
  slug: string;
  title: string;
  description: string;
  direction?: ExamDirection;
  durationMinutes: number;
  questionCount: number;
  mcqCount?: number;
  writtenCount?: number;
  isActive: boolean;
}

export interface PublicExamDetail {
  id: string;
  slug: string;
  title: string;
  description: string;
  direction?: ExamDirection;
  durationMinutes: number;
  isActive: boolean;
  showSolutions: boolean;
  questions: PublicQuestion[];
}

export type AnswerStatus = 'ok' | 'bad' | 'skip' | 'pending';

export interface AnswerDetail {
  questionId: string;
  type?: QuestionType;
  section?: string;
  marks?: number;
  code?: string;
  questionText: string;
  options?: [string, string, string, string];
  selectedIndex: number | null;
  correctIndex?: OptionIndex;
  writtenAnswer?: string | null;
  status: AnswerStatus;
  solution: string;
}

export interface Submission {
  id: string;
  examId: string;
  studentName: string;
  score: number;
  total: number;
  percentage: number;
  mcqTotal?: number;
  writtenTotal?: number;
  writtenAnswered?: number;
  rightCount: number;
  wrongCount: number;
  skippedCount: number;
  usedSeconds: number;
  autoSubmitted: boolean;
  submittedAt: string;
  answers: AnswerDetail[];
}

export interface StudentResultResponse {
  submissionId: string;
  examTitle: string;
  direction?: ExamDirection;
  studentName: string;
  score: number;
  total: number;
  percentage: number;
  mcqTotal?: number;
  writtenTotal?: number;
  writtenAnswered?: number;
  rightCount: number;
  wrongCount: number;
  skippedCount: number;
  usedSeconds: number;
  autoSubmitted: boolean;
  showSolutions: boolean;
  submittedAt: string;
  message: string;
  answers: Array<{
    questionId: string;
    type?: QuestionType;
    section?: string;
    marks?: number;
    code?: string;
    questionText: string;
    options?: [string, string, string, string];
    selectedIndex: number | null;
    correctIndex?: OptionIndex;
    writtenAnswer?: string | null;
    status: AnswerStatus;
    solution?: string;
  }>;
}

export interface AdminExamSummary {
  id: string;
  slug: string;
  title: string;
  description: string;
  direction?: ExamDirection;
  durationMinutes: number;
  isActive: boolean;
  showSolutions: boolean;
  createdAt: string;
  updatedAt: string;
  questionCount: number;
  mcqCount?: number;
  writtenCount?: number;
  submissionCount: number;
  averagePercentage: number | null;
}

export interface StorageStatus {
  mode: 'redis' | 'local-file' | 'vercel-unconfigured';
  writable: boolean;
  warning?: string;
}
