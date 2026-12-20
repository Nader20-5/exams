export type OptionIndex = 0 | 1 | 2 | 3;

export interface Question {
  id: string;
  text: string;
  options: [string, string, string, string];
  correctIndex: OptionIndex;
  solution: string;
}

export interface PublicQuestion {
  id: string;
  text: string;
  options: [string, string, string, string];
}

export interface Exam {
  id: string;
  slug: string;
  title: string;
  description: string;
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
  durationMinutes: number;
  questionCount: number;
  isActive: boolean;
}

export interface PublicExamDetail {
  id: string;
  slug: string;
  title: string;
  description: string;
  durationMinutes: number;
  isActive: boolean;
  showSolutions: boolean;
  questions: PublicQuestion[];
}

export type AnswerStatus = 'ok' | 'bad' | 'skip';

export interface AnswerDetail {
  questionId: string;
  questionText: string;
  options: [string, string, string, string];
  selectedIndex: number | null;
  correctIndex: OptionIndex;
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
  studentName: string;
  score: number;
  total: number;
  percentage: number;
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
    questionText: string;
    options: [string, string, string, string];
    selectedIndex: number | null;
    correctIndex: OptionIndex;
    status: AnswerStatus;
    solution?: string;
  }>;
}

export interface AdminExamSummary {
  id: string;
  slug: string;
  title: string;
  description: string;
  durationMinutes: number;
  isActive: boolean;
  showSolutions: boolean;
  createdAt: string;
  updatedAt: string;
  questionCount: number;
  submissionCount: number;
  averagePercentage: number | null;
}

export interface StorageStatus {
  mode: 'redis' | 'local-file' | 'vercel-unconfigured';
  writable: boolean;
  warning?: string;
}
