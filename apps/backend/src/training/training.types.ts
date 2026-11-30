export const TRAINING_COURSE_SECTIONS = ['required', 'optional'] as const;
export type TrainingCourseSection = (typeof TRAINING_COURSE_SECTIONS)[number];

export const TRAINING_COURSE_TYPES = [
  'VIDEO',
  'PDF',
  'QUIZ',
  'ARTICLE',
] as const;
export type TrainingCourseType = (typeof TRAINING_COURSE_TYPES)[number];

export const TRAINING_COURSE_STATUSES = [
  'not_started',
  'in_progress',
  'completed',
] as const;
export type TrainingCourseStatus = (typeof TRAINING_COURSE_STATUSES)[number];

export type TrainingCourseItem = {
  id: string;
  section: TrainingCourseSection;
  type: TrainingCourseType;
  isRequired: boolean;
  titleCn: string;
  titleEn: string;
  durationLabel: string;
  progressPercent: number;
  status: TrainingCourseStatus;
  description: string;
  tags: string[];
};

export const TRAINING_POSITION_IDS = [
  'FRONT_OF_HOUSE',
  'KITCHEN',
  'SM',
  'STORE_MANAGER_PARTNER',
  'RM',
  'ALL',
] as const;
export const TRAINING_MATERIAL_TYPES = [
  'VIDEO',
  'PDF',
  'QUIZ',
  'ARTICLE',
  'IMAGE',
  'OTHER',
] as const;

/** Upper bound on positions per material (guards against oversized payloads). */
export const MAX_MATERIAL_POSITIONS = 100;

export type TrainingMaterialItem = {
  id: number;
  /** Primary (first selected) position, kept for legacy consumers. */
  positionId: string;
  /** Every position the material applies to; the primary one comes first. */
  positionIds: string[];
  type: string;
  isRequired: boolean;
  isPrintable: boolean;
  title: string;
  description: string | null;
  originalName: string;
  mimeType: string;
  sizeBytes: string;
  bucket: string;
  objectKey: string;
  createdAt: string;
  updatedAt: string;
};

export type TrainingMaterialProgressItem = {
  materialId: number;
  status: 'not_started' | 'in_progress' | 'completed';
  progressPct: number;
  lastOpenedAt: string | null;
  completedAt: string | null;
};

export type TrainingPlanMaterialItem = TrainingMaterialItem & {
  progress: TrainingMaterialProgressItem;
  hasQuiz: boolean;
};

export const TRAINING_QUIZ_QUESTION_TYPES = [
  'single',
  'multiple',
  'boolean',
] as const;
export type TrainingQuizQuestionType =
  (typeof TRAINING_QUIZ_QUESTION_TYPES)[number];

export type TrainingQuizOption = {
  key: string;
  label: string;
};

// Quiz content can be authored/generated in several languages; employees pick
// which one to answer in. App UI stays zh/en/fr, but quiz content is zh/fr/bn.
export const QUIZ_LANGUAGES = ['zh', 'fr', 'bn'] as const;
export type QuizLanguage = (typeof QUIZ_LANGUAGES)[number];
export type LocalizedText = Partial<Record<QuizLanguage, string>>;

export type TrainingQuizTranslations = {
  prompt: LocalizedText;
  options: Record<string, LocalizedText>;
  explanation?: LocalizedText | null;
};

// Sent to the employee while taking the quiz — never includes correct answers.
// `translations` carries the other-language renderings so the client can switch
// languages without another request; base fields stay as the primary fallback.
export type TrainingQuizQuestionPublic = {
  id: number;
  type: TrainingQuizQuestionType;
  prompt: string;
  options: TrainingQuizOption[];
  translations: TrainingQuizTranslations | null;
};

export type TrainingQuizForTaking = {
  quizId: number;
  materialId: number;
  materialTitle: string;
  passingScore: number;
  maxAttempts: number | null;
  attemptsUsed: number;
  bestScore: number | null;
  passed: boolean;
  questions: TrainingQuizQuestionPublic[];
};

export type TrainingQuizQuestionResult = {
  questionId: number;
  correct: boolean;
  correctKeys: string[];
  explanation: string | null;
};

export type TrainingTitleItem = {
  code: string;
  name: {
    zh: string;
    en: string;
    fr: string;
  };
  frameStyle: string;
  unlockPositionCode: string;
  earned: boolean;
  earnedAt: string | null;
};

export type TrainingBadgeMaterialRequirement = {
  materialId: number;
  title: string;
  positionId: string;
  type: string;
};

export type TrainingBadgeItem = {
  code: string;
  name: {
    zh: string;
    en: string;
    fr: string;
  };
  description: {
    zh: string | null;
    en: string | null;
    fr: string | null;
  };
  track: string;
  rarity: string;
  level: number | null;
  iconType: string;
  imageFileName: string | null;
  requiredScore: number;
  requiredCompletionRate: number;
  isActive: boolean;
  sortOrder: number;
  requirements: TrainingBadgeMaterialRequirement[];
};

export type TrainingEmployeeBadgeStatus =
  | 'locked'
  | 'in_progress'
  | 'certified'
  | 'failed';

export type TrainingEmployeeBadgeItem = TrainingBadgeItem & {
  status: TrainingEmployeeBadgeStatus;
  progress: number;
  maxProgress: number;
  completionRate: number;
  score: number | null;
  earnedAt: string | null;
};

export type TrainingMyBadges = {
  badges: TrainingEmployeeBadgeItem[];
  earnedCount: number;
  totalCount: number;
};

export type TrainingQuizAttemptResult = {
  score: number;
  passed: boolean;
  attemptsUsed: number;
  materialCompleted: boolean;
  results: TrainingQuizQuestionResult[];
  newTitles: TrainingTitleItem[];
  newBadges: TrainingEmployeeBadgeItem[];
};

export type TrainingMyTitles = {
  earned: TrainingTitleItem[];
  available: TrainingTitleItem[];
  equippedTitleCode: string | null;
  equippedTitle: TrainingTitleItem | null;
};

export type TrainingTitleRecipient = {
  userId: number;
  name: string;
  email: string;
  accountStatus: string;
  jobRole: string | null;
  restaurant: {
    id: number;
    name: string;
  };
  titles: TrainingTitleItem[];
};

// HQ-facing view of the AI quiz-generation config — the key is always masked.
export type AiQuizConfigView = {
  hasApiKey: boolean;
  apiKeyMasked: string;
  apiKeySource: 'db' | 'env' | 'none';
  baseUrl: string;
  model: string;
  maxTokens: number;
};

// Management view — includes the correct answers, gated by manager permission.
export type TrainingQuizQuestionAdmin = {
  id: number;
  type: TrainingQuizQuestionType;
  prompt: string;
  options: TrainingQuizOption[];
  correctKeys: string[];
  explanation: string | null;
  sortOrder: number;
  translations: TrainingQuizTranslations | null;
};

export type TrainingQuizAdminView = {
  quizId: number;
  materialId: number;
  materialTitle: string;
  passingScore: number;
  questionCount: number;
  maxAttempts: number | null;
  questions: TrainingQuizQuestionAdmin[];
};

export type TrainingQuizDraftOption = {
  key: string;
  label: LocalizedText;
};

// AI drafts are generated in all quiz languages at once.
export type TrainingQuizDraftQuestion = {
  type: TrainingQuizQuestionType;
  prompt: LocalizedText;
  options: TrainingQuizDraftOption[];
  correctKeys: string[];
  explanation: LocalizedText | null;
};

export type TrainingRecordItem = {
  materialId: number;
  title: string;
  positionId: string;
  type: string;
  isRequired: boolean;
  description: string | null;
  originalName: string;
  mimeType: string;
  objectKey: string;
  sizeBytes: string;
  bucket: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  hasQuiz: boolean;
  quizPassed: boolean;
  bestQuizScore: number | null;
  quizAttemptsUsed: number;
  quizScore: number | null;
};

export type TrainingMyRecords = {
  records: TrainingRecordItem[];
  titles: TrainingTitleItem[];
  completedCount: number;
};

export type TrainingPlanSummary = {
  requiredTotal: number;
  requiredCompleted: number;
  completionPercent: number;
};

export type TrainingMyPlan = {
  positionCodes: string[];
  required: TrainingPlanMaterialItem[];
  optional: TrainingPlanMaterialItem[];
  summary: TrainingPlanSummary;
};

export type TrainingStoreProgressUserItem = {
  userId: number;
  name: string;
  email: string;
  jobRole: string | null;
  restaurant: {
    id: number;
    name: string;
  };
  requiredTotal: number;
  requiredCompleted: number;
  completionPercent: number;
  lastOpenedAt: string | null;
};

export type TrainingStoreProgress = {
  restaurant: {
    id: number;
    name: string;
  };
  users: TrainingStoreProgressUserItem[];
  summary: {
    employeeCount: number;
    completedEmployeeCount: number;
    averageCompletionPercent: number;
  };
};

export type TrainingMonthlyReportBadgeItem = {
  code: string;
  name: {
    zh: string;
    en: string;
    fr: string;
  };
  earnedAt: string;
};

export type TrainingMonthlyReportUserItem = {
  userId: number;
  name: string;
  email: string;
  jobRole: string | null;
  restaurant: {
    id: number;
    name: string;
  };
  requiredTotal: number;
  requiredCompleted: number;
  completionPercent: number;
  completedThisMonth: number;
  quizAttemptCount: number;
  quizPassedCount: number;
  quizPassRate: number;
  averageBestScore: number | null;
  newBadgeCount: number;
  badges: TrainingMonthlyReportBadgeItem[];
};

export type TrainingMonthlyReportStoreItem = {
  restaurantId: number;
  restaurantName: string;
  employeeCount: number;
  averageCompletionPercent: number;
  completedEmployeeCount: number;
  completedThisMonth: number;
  quizAttemptCount: number;
  quizPassedCount: number;
  quizPassRate: number;
  averageBestScore: number | null;
  newBadgeCount: number;
};

export type TrainingMonthlyReport = {
  month: string;
  range: {
    from: string;
    to: string;
  };
  scope: {
    restaurantId: number;
    restaurantName: string;
  };
  summary: {
    employeeCount: number;
    averageCompletionPercent: number;
    completedEmployeeCount: number;
    completedThisMonth: number;
    quizAttemptCount: number;
    quizPassedCount: number;
    quizPassRate: number;
    averageBestScore: number | null;
    newBadgeCount: number;
  };
  stores: TrainingMonthlyReportStoreItem[];
  users: TrainingMonthlyReportUserItem[];
};

export type TrainingDiagnostics = {
  unmappedJobRoles: string[];
  positionsWithoutMaterials: string[];
  orphanMaterials: string[];
  rolesResolvingToEmpty: string[];
};

export type TrainingResolvePreview = {
  jobRole: string | null;
  positionCodes: string[];
  requiredCount: number;
  optionalCount: number;
  warnings: {
    jobRole: string;
    reason: string;
  }[];
};

export type TrainingPositionItem = {
  code: string;
  name: {
    zh: string;
    en: string;
    fr: string;
  };
  parentCode: string | null;
  isActive: boolean;
  sortOrder: number;
  children: TrainingPositionItem[];
};

export type TrainingJobRolePositionItem = {
  jobRole: string;
  positionCode: string;
  includeDescendants: boolean;
  grantsAllPositions: boolean;
};
