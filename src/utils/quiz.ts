import {
  QuestionsData,
  QuizQuestion,
  PreparedOption,
  RawQuestion,
  RawTopic,
  UserAnswers,
  QuizStats,
  ReviewFilter,
  SavedSettings,
  QuestionSetId,
  QuestionRange,
} from '../types';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

/**
 * Fisher-Yates (Knuth) shuffle algorithm that returns a new shuffled copy.
 */
export function fisherYatesShuffle<T>(items: readonly T[], randomFn: () => number = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }
  return result;
}

/**
 * Prepares questions by filtering topics, shuffling question order,
 * shuffling options within each question, preserving the correct answer identity,
 * and re-assigning letter labels (A, B, C, D, ...).
 */
export function prepareQuizQuestions(
  allQuestions: RawQuestion[],
  topics: RawTopic[] = [],
  selectedTopicIds: number[] = [],
  countLimit: number | 'all' = 'all',
  randomFn: () => number = Math.random,
  range?: { from: number; to: number }
): QuizQuestion[] {
  const topicMap = new Map<number, string>();
  if (topics) {
    for (const t of topics) {
      topicMap.set(t.id, t.title);
    }
  }

  // 1. Filter questions by range if provided, otherwise by selected topics
  let filtered: RawQuestion[];
  if (range) {
    const minId = Math.min(range.from, range.to);
    const maxId = Math.max(range.from, range.to);
    filtered = allQuestions.filter((q) => q.id >= minId && q.id <= maxId);
  } else {
    const topicSet = new Set(selectedTopicIds);
    filtered = allQuestions.filter((q) => q.topic !== undefined && topicSet.has(q.topic));
  }

  // 2. Shuffle question order with Fisher-Yates
  const shuffledQuestions = fisherYatesShuffle(filtered, randomFn);

  // 3. Take slice if countLimit is set and valid
  const targetCount = countLimit === 'all' || countLimit <= 0 || countLimit > shuffledQuestions.length
    ? shuffledQuestions.length
    : countLimit;
  const sliced = shuffledQuestions.slice(0, targetCount);

  // 4. Transform each question: shuffle options and preserve correct identity
  return sliced.map((q, idx) => {
    // Raw options with their original identity and correctness flag
    const rawOptionObjects = q.options.map((optText, optIdx) => ({
      rawText: optText,
      isCorrect: optIdx === q.correct,
      rawIndex: optIdx,
    }));

    // Shuffle options using Fisher-Yates
    const shuffledOptions = fisherYatesShuffle(rawOptionObjects, randomFn);

    // Assign final options with new letter badges (A, B, C, ...)
    const preparedOptions: PreparedOption[] = shuffledOptions.map((opt, optIndex) => ({
      id: `q${q.id}_opt${opt.rawIndex}`,
      letter: OPTION_LETTERS[optIndex] || String.fromCharCode(65 + optIndex),
      text: opt.rawText,
      isCorrect: opt.isCorrect,
    }));

    return {
      id: idx + 1, // 1-based sequential quiz index
      originalId: q.id,
      src: q.src,
      topicId: q.topic,
      topicTitle: q.topic !== undefined ? (topicMap.get(q.topic) || `Mövzu ${q.topic}`) : undefined,
      questionText: q.question,
      options: preparedOptions,
    };
  });
}

/**
 * Prepares a retry quiz from previously missed (wrong + unanswered) questions.
 */
export function prepareRetryQuizFromMissed(
  allQuestions: RawQuestion[],
  topics: RawTopic[] = [],
  missedOriginalIds: number[],
  randomFn: () => number = Math.random
): QuizQuestion[] {
  const missedSet = new Set(missedOriginalIds);
  const filtered = allQuestions.filter((q) => missedSet.has(q.id));
  const topicMap = new Map<number, string>();
  if (topics) {
    for (const t of topics) {
      topicMap.set(t.id, t.title);
    }
  }

  const shuffledQuestions = fisherYatesShuffle(filtered, randomFn);

  return shuffledQuestions.map((q, idx) => {
    const rawOptionObjects = q.options.map((optText, optIdx) => ({
      rawText: optText,
      isCorrect: optIdx === q.correct,
      rawIndex: optIdx,
    }));

    const shuffledOptions = fisherYatesShuffle(rawOptionObjects, randomFn);

    const preparedOptions: PreparedOption[] = shuffledOptions.map((opt, optIndex) => ({
      id: `retry_q${q.id}_opt${opt.rawIndex}`,
      letter: OPTION_LETTERS[optIndex] || String.fromCharCode(65 + optIndex),
      text: opt.rawText,
      isCorrect: opt.isCorrect,
    }));

    return {
      id: idx + 1,
      originalId: q.id,
      src: q.src,
      topicId: q.topic,
      topicTitle: q.topic !== undefined ? (topicMap.get(q.topic) || `Mövzu ${q.topic}`) : undefined,
      questionText: q.question,
      options: preparedOptions,
    };
  });
}

/**
 * Calculate stats for a finished quiz.
 */
export function calculateQuizStats(questions: QuizQuestion[], userAnswers: UserAnswers): QuizStats {
  const total = questions.length;
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;

  for (const q of questions) {
    const chosenOptionId = userAnswers[q.id];
    if (!chosenOptionId) {
      unansweredCount++;
    } else {
      const chosenOption = q.options.find((opt) => opt.id === chosenOptionId);
      if (chosenOption && chosenOption.isCorrect) {
        correctCount++;
      } else {
        wrongCount++;
      }
    }
  }

  const incorrectTotal = wrongCount + unansweredCount;
  const percentage = total > 0 ? Math.round((correctCount / total) * 100) : 0;

  return {
    total,
    correctCount,
    wrongCount,
    unansweredCount,
    incorrectTotal,
    percentage,
  };
}

export interface ReviewItem {
  question: QuizQuestion;
  userAnswer?: PreparedOption;
  correctAnswer: PreparedOption;
  status: 'correct' | 'wrong' | 'unanswered';
}

/**
 * Get review items based on active filter.
 * Standard requirement: "A review list of all questions answered wrongly or left unanswered"
 * Filter tabs: "Hamısı" (all wrong + unanswered) / "Yanlış" / "Cavabsız"
 */
export function getReviewList(
  questions: QuizQuestion[],
  userAnswers: UserAnswers,
  filter: ReviewFilter = 'all'
): ReviewItem[] {
  const reviewItems: ReviewItem[] = [];

  for (const q of questions) {
    const chosenId = userAnswers[q.id];
    const correctAnswer = q.options.find((opt) => opt.isCorrect);
    if (!correctAnswer) continue; // safety

    if (!chosenId) {
      // Unanswered
      if (filter === 'all' || filter === 'unanswered') {
        reviewItems.push({
          question: q,
          correctAnswer,
          status: 'unanswered',
        });
      }
    } else {
      const chosenOption = q.options.find((opt) => opt.id === chosenId);
      if (chosenOption?.isCorrect) {
        // Correct - not included in errors review list
      } else {
        // Wrong
        if (filter === 'all' || filter === 'wrong') {
          reviewItems.push({
            question: q,
            userAnswer: chosenOption,
            correctAnswer,
            status: 'wrong',
          });
        }
      }
    }
  }

  return reviewItems;
}

const SETTINGS_KEY = 'mulki_mudafie_quiz_settings';

const DEFAULT_SET_RANGES: Record<'mobil' | 'avtomatika', QuestionRange> = {
  mobil: { from: 1, to: 200 },
  avtomatika: { from: 1, to: 140 },
};

function clampRange(
  raw: unknown,
  maxLimit: number,
  fallback: QuestionRange
): QuestionRange {
  if (
    raw &&
    typeof raw === 'object' &&
    typeof (raw as QuestionRange).from === 'number' &&
    typeof (raw as QuestionRange).to === 'number' &&
    Number.isFinite((raw as QuestionRange).from) &&
    Number.isFinite((raw as QuestionRange).to)
  ) {
    return {
      from: Math.max(1, Math.min(maxLimit, Math.trunc((raw as QuestionRange).from))),
      to: Math.max(1, Math.min(maxLimit, Math.trunc((raw as QuestionRange).to))),
    };
  }
  return fallback;
}

export function loadSavedSettings(defaultTopicIds: number[]): {
  questionSet: QuestionSetId;
  selectedTopicIds: number[];
  countLimit: number | 'all' | 'custom';
  customCount?: number;
  setRanges: Record<'mobil' | 'avtomatika', QuestionRange>;
} {
  const defaultSettings = {
    questionSet: 'lecture' as QuestionSetId,
    selectedTopicIds: defaultTopicIds,
    countLimit: 'all' as number | 'all' | 'custom',
    customCount: undefined as number | undefined,
    setRanges: {
      mobil: { ...DEFAULT_SET_RANGES.mobil },
      avtomatika: { ...DEFAULT_SET_RANGES.avtomatika },
    },
  };

  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      let questionSet: QuestionSetId = 'lecture';
      if (parsed.questionSet === 'r25') questionSet = 'r25';
      else if (parsed.questionSet === 'mobil') questionSet = 'mobil';
      else if (parsed.questionSet === 'avtomatika') questionSet = 'avtomatika';

      const countLimit: number | 'all' | 'custom' =
        parsed.countLimit === 'all' || parsed.countLimit === 'custom' || typeof parsed.countLimit === 'number'
          ? parsed.countLimit
          : 'all';

      const customCount =
        typeof parsed.customCount === 'number' && parsed.customCount > 0
          ? parsed.customCount
          : undefined;

      const mobilRange = clampRange(
        parsed.setRanges?.mobil ?? parsed.mobilRange,
        200,
        DEFAULT_SET_RANGES.mobil
      );
      const avtomatikaRange = clampRange(
        parsed.setRanges?.avtomatika,
        140,
        DEFAULT_SET_RANGES.avtomatika
      );

      return {
        questionSet,
        selectedTopicIds:
          Array.isArray(parsed.selectedTopicIds) && parsed.selectedTopicIds.length > 0
            ? parsed.selectedTopicIds
            : defaultTopicIds,
        countLimit,
        customCount,
        setRanges: {
          mobil: mobilRange,
          avtomatika: avtomatikaRange,
        },
      };
    }
  } catch (err) {
    // LocalStorage may be blocked or unavailable
    console.warn('LocalStorage unavailable:', err);
  }

  return defaultSettings;
}

export function saveSettings(settings: SavedSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (err) {
    console.warn('Unable to save settings to localStorage:', err);
  }
}
