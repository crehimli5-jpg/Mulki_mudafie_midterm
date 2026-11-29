import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fisherYatesShuffle,
  prepareQuizQuestions,
  calculateQuizStats,
  getReviewList,
  prepareRetryQuizFromMissed,
} from './quiz';
import { RawQuestion, RawTopic, UserAnswers } from '../types';

const mockTopics: RawTopic[] = [
  { id: 1, title: 'Mövzu 1 başlığı', count: 2 },
  { id: 2, title: 'Mövzu 2 başlığı', count: 2 },
];

const mockQuestions: RawQuestion[] = [
  {
    id: 101,
    src: 1,
    topic: 1,
    question: 'Sual 1 mətni?',
    options: ['Cavab A', 'Cavab B', 'Cavab C', 'Cavab D', 'Cavab E'],
    correct: 2, // 'Cavab C' is correct
  },
  {
    id: 102,
    src: 2,
    topic: 1,
    question: 'Sual 2 mətni?',
    options: ['Cavab 1', 'Cavab 2', 'Cavab 3', 'Cavab 4', 'Cavab 5', 'Cavab 6'],
    correct: 0, // 'Cavab 1' is correct (6 options test)
  },
  {
    id: 201,
    src: 3,
    topic: 2,
    question: 'Sual 3 mətni?',
    options: ['Cavab X', 'Cavab Y', 'Cavab Z'],
    correct: 1, // 'Cavab Y' is correct
  },
];

test('fisherYatesShuffle maintains all elements and length', () => {
  const original = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const shuffled = fisherYatesShuffle(original);
  assert.equal(shuffled.length, original.length);
  assert.deepEqual(new Set(shuffled), new Set(original));
});

test('prepareQuizQuestions filters by selected topics', () => {
  const preparedTopic1 = prepareQuizQuestions(mockQuestions, mockTopics, [1], 'all');
  assert.equal(preparedTopic1.length, 2);
  assert.equal(preparedTopic1.every((q) => q.topicId === 1), true);

  const preparedTopic2 = prepareQuizQuestions(mockQuestions, mockTopics, [2], 'all');
  assert.equal(preparedTopic2.length, 1);
  assert.equal(preparedTopic2[0].topicId, 2);
});

test('prepareQuizQuestions preserves correct answer identity after options shuffle', () => {
  // Run multiple iterations with random shuffles
  for (let i = 0; i < 20; i++) {
    const prepared = prepareQuizQuestions(mockQuestions, mockTopics, [1, 2], 'all');
    for (const q of prepared) {
      const originalRaw = mockQuestions.find((mq) => mq.id === q.originalId)!;
      const expectedCorrectText = originalRaw.options[originalRaw.correct];

      const correctPreparedOption = q.options.find((opt) => opt.isCorrect);
      assert.ok(correctPreparedOption, `Question ${q.id} must have a marked correct option`);
      assert.equal(correctPreparedOption?.text, expectedCorrectText);

      // Verify each option has a distinct letter A, B, C, D...
      const letters = q.options.map((opt) => opt.letter);
      assert.equal(letters[0], 'A');
      assert.equal(letters[1], 'B');
      assert.equal(letters[2], 'C');
      if (q.options.length >= 5) {
        assert.equal(letters[3], 'D');
        assert.equal(letters[4], 'E');
      }
      if (q.options.length >= 6) {
        assert.equal(letters[5], 'F');
      }
    }
  }
});

test('prepareQuizQuestions respects count limit', () => {
  const prepared = prepareQuizQuestions(mockQuestions, mockTopics, [1, 2], 2);
  assert.equal(prepared.length, 2);
});

test('calculateQuizStats correctly tabulates scores', () => {
  const prepared = prepareQuizQuestions(mockQuestions, mockTopics, [1, 2], 'all');
  // q1: correct, q2: wrong, q3: unanswered
  const userAnswers: UserAnswers = {};

  // Find correct option for question 1
  const q1Correct = prepared[0].options.find((o) => o.isCorrect)!;
  userAnswers[prepared[0].id] = q1Correct.id;

  // Find WRONG option for question 2
  const q2Wrong = prepared[1].options.find((o) => !o.isCorrect)!;
  userAnswers[prepared[1].id] = q2Wrong.id;

  // Leave question 3 unanswered

  const stats = calculateQuizStats(prepared, userAnswers);
  assert.equal(stats.total, 3);
  assert.equal(stats.correctCount, 1);
  assert.equal(stats.wrongCount, 1);
  assert.equal(stats.unansweredCount, 1);
  assert.equal(stats.incorrectTotal, 2);
  assert.equal(stats.percentage, 33); // 1/3 ~ 33%
});

test('getReviewList correctly extracts wrong and unanswered questions with filters', () => {
  const prepared = prepareQuizQuestions(mockQuestions, mockTopics, [1, 2], 'all');
  const userAnswers: UserAnswers = {};

  const q1Correct = prepared[0].options.find((o) => o.isCorrect)!;
  userAnswers[prepared[0].id] = q1Correct.id;

  const q2Wrong = prepared[1].options.find((o) => !o.isCorrect)!;
  userAnswers[prepared[1].id] = q2Wrong.id;

  // All failed (wrong + unanswered)
  const allReview = getReviewList(prepared, userAnswers, 'all');
  assert.equal(allReview.length, 2);

  // Wrong only
  const wrongReview = getReviewList(prepared, userAnswers, 'wrong');
  assert.equal(wrongReview.length, 1);
  assert.equal(wrongReview[0].status, 'wrong');
  assert.equal(wrongReview[0].question.id, prepared[1].id);

  // Unanswered only
  const unansweredReview = getReviewList(prepared, userAnswers, 'unanswered');
  assert.equal(unansweredReview.length, 1);
  assert.equal(unansweredReview[0].status, 'unanswered');
  assert.equal(unansweredReview[0].question.id, prepared[2].id);
});

test('prepareRetryQuizFromMissed builds reshuffled quiz for missed questions', () => {
  const retryQuestions = prepareRetryQuizFromMissed(mockQuestions, mockTopics, [102, 201]);
  assert.equal(retryQuestions.length, 2);
  const ids = retryQuestions.map((q) => q.originalId);
  assert.ok(ids.includes(102));
  assert.ok(ids.includes(201));
});

test('both datasets (questions.json and r25.json) have exact expected counts and valid options', async () => {
  const questionsData = await import('../data/questions.json', { with: { type: 'json' } });
  const r25Data = await import('../data/r25.json', { with: { type: 'json' } });

  // 1. Lecture set (questions.json): 367 questions, [54, 44, 54, 56, 63, 48, 48]
  assert.equal(questionsData.default.questions.length, 367);
  const lectureCounts = questionsData.default.topics.map((t: { count: number }) => t.count);
  assert.deepEqual(lectureCounts, [54, 44, 54, 56, 63, 48, 48]);

  // 2. R25 set (r25.json): 204 questions, [34, 31, 33, 22, 29, 23, 32]
  assert.equal(r25Data.default.questions.length, 204);
  const r25Counts = r25Data.default.topics.map((t: { count: number }) => t.count);
  assert.deepEqual(r25Counts, [34, 31, 33, 22, 29, 23, 32]);

  // Verify answer keys are within range
  for (const q of questionsData.default.questions) {
    assert.ok(q.correct >= 0 && q.correct < q.options.length, `q ${q.id} correct option out of bounds`);
  }
  for (const q of r25Data.default.questions) {
    assert.ok(q.correct >= 0 && q.correct < q.options.length, `r25 q ${q.id} correct option out of bounds`);
  }
});

test('mobil.json dataset has exact 200 questions, ids 1..200 and valid options', async () => {
  const mobilData = await import('../data/mobil.json', { with: { type: 'json' } });
  assert.equal(mobilData.default.total, 200);
  assert.equal(mobilData.default.questions.length, 200);

  for (let i = 0; i < 200; i++) {
    const q = mobilData.default.questions[i];
    assert.equal(q.id, i + 1, `Question at index ${i} must have id ${i + 1}`);
    assert.equal(q.src, i + 1, `Question at index ${i} must have src ${i + 1}`);
    assert.ok(q.options.length >= 2, `Question ${q.id} must have at least 2 options`);
    assert.ok(q.correct >= 0 && q.correct < q.options.length, `Question ${q.id} correct index out of bounds`);
  }
});

test('prepareQuizQuestions works with range parameter for mobil set', async () => {
  const mobilData = await import('../data/mobil.json', { with: { type: 'json' } });
  const questions = mobilData.default.questions;

  // Full range 1..200 with 'all'
  const all200 = prepareQuizQuestions(questions, [], [], 'all', Math.random, { from: 1, to: 200 });
  assert.equal(all200.length, 200);

  // Partial range 1..100 with 'all'
  const first100 = prepareQuizQuestions(questions, [], [], 'all', Math.random, { from: 1, to: 100 });
  assert.equal(first100.length, 100);
  assert.ok(first100.every((q) => q.originalId >= 1 && q.originalId <= 100));

  // Partial range 51..120 with 20 questions limit
  const sample20 = prepareQuizQuestions(questions, [], [], 20, Math.random, { from: 51, to: 120 });
  assert.equal(sample20.length, 20);
  assert.ok(sample20.every((q) => q.originalId >= 51 && q.originalId <= 120));

  // Verify answer keys are strictly preserved
  for (const q of sample20) {
    const raw = questions.find((rq: { id: number }) => rq.id === q.originalId)!;
    const expectedCorrectText = raw.options[raw.correct];
    const correctOpt = q.options.find((o) => o.isCorrect);
    assert.ok(correctOpt, `Quiz question ${q.id} must have a marked correct option`);
    assert.equal(correctOpt?.text, expectedCorrectText);
  }
});

test('avtomatika.json dataset has exact 140 questions, ids 1..140 and valid options including 4-option questions', async () => {
  const avtomatikaData = await import('../data/avtomatika.json', { with: { type: 'json' } });
  assert.equal(avtomatikaData.default.total, 140);
  assert.equal(avtomatikaData.default.questions.length, 140);

  let fourOptionCount = 0;
  for (let i = 0; i < 140; i++) {
    const q = avtomatikaData.default.questions[i];
    assert.equal(q.id, i + 1, `Question at index ${i} must have id ${i + 1}`);
    assert.equal(q.src, i + 1, `Question at index ${i} must have src ${i + 1}`);
    assert.ok(q.options.length >= 4 && q.options.length <= 6, `Question ${q.id} options length unexpected: ${q.options.length}`);
    if (q.options.length === 4) fourOptionCount++;
    assert.ok(q.correct >= 0 && q.correct < q.options.length, `Question ${q.id} correct index out of bounds`);
  }
  assert.equal(fourOptionCount, 2, 'Expected exactly two 4-option questions (ids 55 and 56)');
});

test('prepareQuizQuestions works with range parameter for avtomatika set including 4-option questions', async () => {
  const avtomatikaData = await import('../data/avtomatika.json', { with: { type: 'json' } });
  const questions = avtomatikaData.default.questions;

  const all140 = prepareQuizQuestions(questions, [], [], 'all', Math.random, { from: 1, to: 140 });
  assert.equal(all140.length, 140);

  const first70 = prepareQuizQuestions(questions, [], [], 'all', Math.random, { from: 1, to: 70 });
  assert.equal(first70.length, 70);
  assert.ok(first70.every((q) => q.originalId >= 1 && q.originalId <= 70));

  const q55 = first70.find((q) => q.originalId === 55)!;
  assert.equal(q55.options.length, 4);
  assert.deepEqual(q55.options.map((o) => o.letter), ['A', 'B', 'C', 'D']);

  const sample20 = prepareQuizQuestions(questions, [], [], 20, Math.random, { from: 1, to: 70 });
  assert.equal(sample20.length, 20);
  for (const q of sample20) {
    const raw = questions.find((rq: { id: number }) => rq.id === q.originalId)!;
    const expectedCorrectText = raw.options[raw.correct];
    const correctOpt = q.options.find((o) => o.isCorrect);
    assert.ok(correctOpt, `Quiz question ${q.id} must have a marked correct option`);
    assert.equal(correctOpt?.text, expectedCorrectText);
  }
});
