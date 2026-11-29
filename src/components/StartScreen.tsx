import React, { useState, useEffect, useMemo } from 'react';
import { RawTopic, QuestionSetId, QuestionRange } from '../types';
import {
  Check,
  Play,
  CheckCircle2,
  BookOpen,
  Sliders,
  Layers,
  Database,
  AlertCircle,
  Binary,
} from 'lucide-react';

interface StartScreenProps {
  topics: RawTopic[];
  selectedTopicIds: number[];
  countLimit: number | 'all' | 'custom';
  customCount: number;
  onChangeCustomCount: (count: number) => void;
  activeSet: QuestionSetId;
  onSelectSet: (set: QuestionSetId) => void;
  onToggleTopic: (topicId: number) => void;
  onSelectAll: () => void;
  onClearAll: () => void;
  onChangeCountLimit: (limit: number | 'all' | 'custom') => void;
  onStartQuiz: (overrideRange?: QuestionRange) => void;
  totalAvailableQuestions: number;
  activeRange: QuestionRange;
  onChangeRange: (range: QuestionRange) => void;
}

const COUNT_OPTIONS: Array<{ label: string; value: number | 'all' | 'custom' }> = [
  { label: 'Hamısı', value: 'all' },
  { label: '10', value: 10 },
  { label: '20', value: 20 },
  { label: '30', value: 30 },
  { label: '50', value: 50 },
  { label: 'Özəl', value: 'custom' },
];

export const StartScreen: React.FC<StartScreenProps> = ({
  topics,
  selectedTopicIds,
  countLimit,
  customCount,
  onChangeCustomCount,
  activeSet,
  onSelectSet,
  onToggleTopic,
  onSelectAll,
  onClearAll,
  onChangeCountLimit,
  onStartQuiz,
  totalAvailableQuestions,
  activeRange,
  onChangeRange,
}) => {
  const isRangeSet = activeSet === 'mobil' || activeSet === 'avtomatika';
  const maxRangeNumber = totalAvailableQuestions;

  // Local string state for range inputs to allow natural user typing (empty, backspace)
  const [rangeFromStr, setRangeFromStr] = useState<string>(() => String(activeRange?.from ?? 1));
  const [rangeToStr, setRangeToStr] = useState<string>(() =>
    String(activeRange?.to ?? maxRangeNumber)
  );

  // Sync with activeRange prop when set changes
  useEffect(() => {
    if (isRangeSet && activeRange) {
      setRangeFromStr(String(activeRange.from));
      setRangeToStr(String(activeRange.to));
    }
  }, [activeSet, isRangeSet, activeRange.from, activeRange.to]);

  // Local state for custom count input string
  const [customCountStr, setCustomCountStr] = useState<string>(() =>
    customCount > 0 ? String(customCount) : '20'
  );

  useEffect(() => {
    if (customCount > 0) {
      setCustomCountStr(String(customCount));
    }
  }, [customCount]);

  // Parse range numbers
  const parsedFrom = parseInt(rangeFromStr.trim(), 10);
  const parsedTo = parseInt(rangeToStr.trim(), 10);

  const isRangeFromEmpty = rangeFromStr.trim() === '';
  const isRangeToEmpty = rangeToStr.trim() === '';
  const isRangeEmpty = isRangeFromEmpty || isRangeToEmpty || isNaN(parsedFrom) || isNaN(parsedTo);

  // If first number > second number
  const isRangeOrderError = !isRangeEmpty && parsedFrom > parsedTo;

  // Selected questions count for Range-based sets vs Topic-based sets
  const selectedQuestionsCount = useMemo(() => {
    if (isRangeSet) {
      if (isRangeEmpty || isRangeOrderError) return 0;
      const validFrom = Math.max(1, Math.min(maxRangeNumber, parsedFrom));
      const validTo = Math.max(1, Math.min(maxRangeNumber, parsedTo));
      if (validFrom > validTo) return 0;
      return Math.max(0, validTo - validFrom + 1);
    } else {
      const selectedSet = new Set(selectedTopicIds);
      return topics
        .filter((t) => selectedSet.has(t.id))
        .reduce((sum, t) => sum + t.count, 0);
    }
  }, [isRangeSet, isRangeEmpty, isRangeOrderError, parsedFrom, parsedTo, maxRangeNumber, topics, selectedTopicIds]);

  // Clamped custom count
  const validCustomCount = useMemo(() => {
    const val = parseInt(customCountStr.trim(), 10);
    if (isNaN(val) || val <= 0) return Math.min(20, Math.max(1, selectedQuestionsCount));
    if (selectedQuestionsCount > 0 && val > selectedQuestionsCount) return selectedQuestionsCount;
    return val;
  }, [customCountStr, selectedQuestionsCount]);

  // Actual number of questions that will be taken
  const questionsToTake = useMemo(() => {
    if (selectedQuestionsCount === 0) return 0;
    if (countLimit === 'all') return selectedQuestionsCount;
    if (countLimit === 'custom') {
      return Math.min(validCustomCount, selectedQuestionsCount);
    }
    return Math.min(countLimit, selectedQuestionsCount);
  }, [selectedQuestionsCount, countLimit, validCustomCount]);

  // Validation state for Start button
  const isStartDisabled = useMemo(() => {
    if (isRangeSet) {
      return isRangeEmpty || isRangeOrderError || selectedQuestionsCount <= 0;
    } else {
      return selectedTopicIds.length === 0 || selectedQuestionsCount <= 0;
    }
  }, [isRangeSet, isRangeEmpty, isRangeOrderError, selectedQuestionsCount, selectedTopicIds.length]);

  const hasAnyTopicSelected = selectedTopicIds.length > 0;
  const isAllTopicsSelected = topics.length > 0 && selectedTopicIds.length === topics.length;

  // Handlers for range inputs
  const handleRangeFromChange = (val: string) => {
    const numeric = val.replace(/[^\d]/g, '');
    setRangeFromStr(numeric);
    const nFrom = parseInt(numeric, 10);
    const nTo = parseInt(rangeToStr, 10);
    if (!isNaN(nFrom) && !isNaN(nTo) && nFrom >= 1 && nTo <= maxRangeNumber && nFrom <= nTo) {
      onChangeRange({ from: nFrom, to: nTo });
    }
  };

  const handleRangeToChange = (val: string) => {
    const numeric = val.replace(/[^\d]/g, '');
    setRangeToStr(numeric);
    const nFrom = parseInt(rangeFromStr, 10);
    const nTo = parseInt(numeric, 10);
    if (!isNaN(nFrom) && !isNaN(nTo) && nFrom >= 1 && nTo <= maxRangeNumber && nFrom <= nTo) {
      onChangeRange({ from: nFrom, to: nTo });
    }
  };

  const handleRangeFromBlur = (): QuestionRange | null => {
    if (rangeFromStr.trim() === '') return null;
    let nFrom = parseInt(rangeFromStr.trim(), 10);
    if (isNaN(nFrom)) return null;
    if (nFrom < 1) nFrom = 1;
    if (nFrom > maxRangeNumber) nFrom = maxRangeNumber;
    setRangeFromStr(String(nFrom));

    if (rangeToStr.trim() === '') return null;
    let nTo = parseInt(rangeToStr.trim(), 10);
    if (isNaN(nTo)) return null;
    nTo = Math.max(1, Math.min(maxRangeNumber, nTo));

    const updated = { from: nFrom, to: nTo };
    onChangeRange(updated);
    return updated;
  };

  const handleRangeToBlur = (): QuestionRange | null => {
    if (rangeToStr.trim() === '') return null;
    let nTo = parseInt(rangeToStr.trim(), 10);
    if (isNaN(nTo)) return null;
    if (nTo > maxRangeNumber) nTo = maxRangeNumber;
    if (nTo < 1) nTo = 1;
    setRangeToStr(String(nTo));

    if (rangeFromStr.trim() === '') return null;
    let nFrom = parseInt(rangeFromStr.trim(), 10);
    if (isNaN(nFrom)) return null;
    nFrom = Math.max(1, Math.min(maxRangeNumber, nFrom));

    const updated = { from: nFrom, to: nTo };
    onChangeRange(updated);
    return updated;
  };

  const validateAndGetClampedRange = (): QuestionRange | null => {
    if (isRangeEmpty || isRangeOrderError) return null;
    const clampedFrom = Math.max(1, Math.min(maxRangeNumber, parsedFrom));
    const clampedTo = Math.max(1, Math.min(maxRangeNumber, parsedTo));
    if (clampedFrom > clampedTo) return null;
    setRangeFromStr(String(clampedFrom));
    setRangeToStr(String(clampedTo));
    const clamped = { from: clampedFrom, to: clampedTo };
    onChangeRange(clamped);
    return clamped;
  };

  const handleCustomCountChange = (val: string) => {
    const numeric = val.replace(/[^\d]/g, '');
    setCustomCountStr(numeric);
    const num = parseInt(numeric, 10);
    if (!isNaN(num) && num > 0) {
      onChangeCustomCount(num);
    }
  };

  const handleCustomCountBlur = () => {
    let num = parseInt(customCountStr.trim(), 10);
    if (isNaN(num) || num < 1) num = 1;
    if (selectedQuestionsCount > 0 && num > selectedQuestionsCount) {
      num = selectedQuestionsCount;
    }
    setCustomCountStr(String(num));
    onChangeCustomCount(num);
  };

  const handleStartAction = () => {
    if (isStartDisabled) return;
    if (isRangeSet) {
      const clamped = validateAndGetClampedRange();
      if (!clamped) return;
      if (countLimit === 'custom') {
        handleCustomCountBlur();
      }
      onStartQuiz(clamped);
    } else {
      if (countLimit === 'custom') {
        handleCustomCountBlur();
      }
      onStartQuiz();
    }
  };

  const handleRangeKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleStartAction();
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-8">
      {/* Title & Introduction */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-semibold uppercase tracking-wider">
          <BookOpen className="w-3.5 h-3.5" />
          Universitet İmtahanına Hazırlıq
        </div>
        <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Mülki müdafiə – Özünüsınaq testi
        </h1>
        <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base max-w-xl mx-auto leading-relaxed">
          {isRangeSet
            ? 'Sual aralığını və miqdarını seçərək biliyinizi yoxlayın. Hər testdə suallar və variantlar qarışdırılır.'
            : 'Mövzuları seçərək biliyinizi yoxlayın. Hər testdə suallar və variantlar qarışdırılır, düzgün cavablar dəqiqliklə qorunur.'}
        </p>

        {/* Total Questions Verification Badge */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 text-xs font-medium border border-slate-200 dark:border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>
            {activeSet === 'lecture' && (
              <>
                Mühazirə sualları: <strong>{totalAvailableQuestions} sual</strong> (7 mövzu)
              </>
            )}
            {activeSet === 'r25' && (
              <>
                R25 sualları: <strong>{totalAvailableQuestions} sual</strong> (7 mövzu)
              </>
            )}
            {activeSet === 'mobil' && (
              <>
                Mobil və sensor sistemlər: <strong>{totalAvailableQuestions} sual</strong>
              </>
            )}
            {activeSet === 'avtomatika' && (
              <>
                Avtomatika, məntiq və oyunlar: <strong>{totalAvailableQuestions} sual</strong>
              </>
            )}
          </span>
        </div>
      </div>

      {/* Sual toplusu (Question Set Selector) - Big radio cards */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h2 className="font-bold text-slate-900 dark:text-white text-base">
              Sual toplusu
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            İstifadə ediləcək test bazasını seçin
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Sual toplusu seçimi">
          {/* Option 1: Mühazirə sualları */}
          <button
            type="button"
            role="radio"
            aria-checked={activeSet === 'lecture'}
            onClick={() => onSelectSet('lecture')}
            className={`w-full p-4 rounded-xl text-left transition-all border cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 flex flex-col justify-between ${
              activeSet === 'lecture'
                ? 'border-2 border-blue-600 dark:border-blue-500 bg-blue-50/60 dark:bg-blue-950/40 text-blue-950 dark:text-blue-50 ring-2 ring-blue-500/20 shadow-xs'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
            }`}
          >
            <div className="space-y-1">
              <div className="font-bold text-sm sm:text-base text-slate-900 dark:text-white">
                Mühazirə sualları
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Əsas mühazirə materialları üzrə tam baza
              </div>
            </div>
            <div className="pt-3">
              <span
                className={`inline-block text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                  activeSet === 'lecture'
                    ? 'bg-blue-600 text-white border-blue-600 dark:bg-blue-500 dark:border-blue-500'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600'
                }`}
              >
                367 sual
              </span>
            </div>
          </button>

          {/* Option 2: R25 – Modul 1 Ara imtahan 1 */}
          <button
            type="button"
            role="radio"
            aria-checked={activeSet === 'r25'}
            onClick={() => onSelectSet('r25')}
            className={`w-full p-4 rounded-xl text-left transition-all border cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 flex flex-col justify-between ${
              activeSet === 'r25'
                ? 'border-2 border-blue-600 dark:border-blue-500 bg-blue-50/60 dark:bg-blue-950/40 text-blue-950 dark:text-blue-50 ring-2 ring-blue-500/20 shadow-xs'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
            }`}
          >
            <div className="space-y-1">
              <div className="font-bold text-sm sm:text-base text-slate-900 dark:text-white">
                R25 – Modul 1 Ara imtahan 1
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                R25 ara imtahan sualları toplusu
              </div>
            </div>
            <div className="pt-3">
              <span
                className={`inline-block text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                  activeSet === 'r25'
                    ? 'bg-blue-600 text-white border-blue-600 dark:bg-blue-500 dark:border-blue-500'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600'
                }`}
              >
                204 sual
              </span>
            </div>
          </button>

          {/* Option 3: Mobil və sensor sistemlər */}
          <button
            type="button"
            role="radio"
            aria-checked={activeSet === 'mobil'}
            onClick={() => onSelectSet('mobil')}
            className={`w-full p-4 rounded-xl text-left transition-all border cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 flex flex-col justify-between ${
              activeSet === 'mobil'
                ? 'border-2 border-blue-600 dark:border-blue-500 bg-blue-50/60 dark:bg-blue-950/40 text-blue-950 dark:text-blue-50 ring-2 ring-blue-500/20 shadow-xs'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
            }`}
          >
            <div className="space-y-1">
              <div className="font-bold text-sm sm:text-base text-slate-900 dark:text-white">
                Mobil və sensor sistemlər
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Ara imtahan 1 (00600) sualları
              </div>
            </div>
            <div className="pt-3">
              <span
                className={`inline-block text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                  activeSet === 'mobil'
                    ? 'bg-blue-600 text-white border-blue-600 dark:bg-blue-500 dark:border-blue-500'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600'
                }`}
              >
                200 sual
              </span>
            </div>
          </button>

          {/* Option 4: Avtomatika, məntiq və oyunlar */}
          <button
            type="button"
            role="radio"
            aria-checked={activeSet === 'avtomatika'}
            onClick={() => onSelectSet('avtomatika')}
            className={`w-full p-4 rounded-xl text-left transition-all border cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 flex flex-col justify-between ${
              activeSet === 'avtomatika'
                ? 'border-2 border-blue-600 dark:border-blue-500 bg-blue-50/60 dark:bg-blue-950/40 text-blue-950 dark:text-blue-50 ring-2 ring-blue-500/20 shadow-xs'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
            }`}
          >
            <div className="space-y-1">
              <div className="font-bold text-sm sm:text-base text-slate-900 dark:text-white">
                Avtomatika, məntiq və oyunlar
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Ara imtahan 1 (00153) sualları
              </div>
            </div>
            <div className="pt-3">
              <span
                className={`inline-block text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                  activeSet === 'avtomatika'
                    ? 'bg-blue-600 text-white border-blue-600 dark:bg-blue-500 dark:border-blue-500'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600'
                }`}
              >
                140 sual
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* Conditionally Render: Reusable Question Range Selector for Mobil/Avtomatika OR Topics Box for Lecture/R25 */}
      {isRangeSet ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Binary className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h2 className="font-bold text-slate-900 dark:text-white text-base">
                Sual nömrəsi aralığı
              </h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Mənbə üzrə sual nömrələri (1–{maxRangeNumber})
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-36">
                <label htmlFor="range-from-input" className="sr-only">
                  Başlanğıc sual nömrəsi
                </label>
                <input
                  id="range-from-input"
                  type="text"
                  inputMode="numeric"
                  value={rangeFromStr}
                  onChange={(e) => handleRangeFromChange(e.target.value)}
                  onBlur={handleRangeFromBlur}
                  onKeyDown={handleRangeKeyDown}
                  placeholder="1"
                  className={`w-full py-3 px-4 rounded-xl text-center font-black text-xl transition-all border bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                    isRangeOrderError
                      ? 'border-rose-400 focus:ring-rose-500 text-rose-600 dark:text-rose-400 bg-rose-50/50 dark:bg-rose-950/30'
                      : 'border-slate-300 dark:border-slate-700 focus:ring-blue-500'
                  }`}
                />
              </div>

              <span className="text-slate-400 dark:text-slate-500 font-black text-2xl select-none">
                –
              </span>

              <div className="relative flex-1 sm:w-36">
                <label htmlFor="range-to-input" className="sr-only">
                  Son sual nömrəsi
                </label>
                <input
                  id="range-to-input"
                  type="text"
                  inputMode="numeric"
                  value={rangeToStr}
                  onChange={(e) => handleRangeToChange(e.target.value)}
                  onBlur={handleRangeToBlur}
                  onKeyDown={handleRangeKeyDown}
                  placeholder={String(maxRangeNumber)}
                  className={`w-full py-3 px-4 rounded-xl text-center font-black text-xl transition-all border bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                    isRangeOrderError
                      ? 'border-rose-400 focus:ring-rose-500 text-rose-600 dark:text-rose-400 bg-rose-50/50 dark:bg-rose-950/30'
                      : 'border-slate-300 dark:border-slate-700 focus:ring-blue-500'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Validation error message if from > to */}
          {isRangeOrderError && (
            <div className="text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1.5 pt-1 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Başlanğıc nömrəsi sondan böyük ola bilməz</span>
            </div>
          )}

          {/* Warning if fields are empty */}
          {!isRangeOrderError && isRangeEmpty && (
            <div className="text-amber-600 dark:text-amber-400 text-xs font-medium flex items-center gap-1.5 pt-1">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Zəhmət olmasa aralığı tam daxil edin (1–{maxRangeNumber})</span>
            </div>
          )}

          {/* Live count footer */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-sm">
            <span className="text-slate-600 dark:text-slate-400 font-medium">
              Seçilmiş sual sayı:
            </span>
            <span
              className={`font-black text-base ${
                isRangeOrderError || isRangeEmpty
                  ? 'text-slate-400 dark:text-slate-500'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {isRangeOrderError || isRangeEmpty ? '0 sual' : `${selectedQuestionsCount} sual`}
            </span>
          </div>
        </div>
      ) : (
        /* Topics Selection Box for Lecture and R25 */
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          {/* Controls Header */}
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <span className="font-bold text-slate-900 dark:text-white text-base">
                Mövzular ({topics.length})
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onSelectAll}
                disabled={isAllTopicsSelected}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                  isAllTopicsSelected
                    ? 'bg-slate-100 dark:bg-slate-800/40 text-slate-400 dark:text-slate-600 border-slate-200 dark:border-slate-800 cursor-not-allowed'
                    : 'bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/90 cursor-pointer'
                }`}
              >
                Hamısını seç
              </button>
              <button
                type="button"
                onClick={onClearAll}
                disabled={!hasAnyTopicSelected}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                  !hasAnyTopicSelected
                    ? 'bg-slate-100 dark:bg-slate-800/40 text-slate-400 dark:text-slate-600 border-slate-200 dark:border-slate-800 cursor-not-allowed'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer'
                }`}
              >
                Təmizlə
              </button>
            </div>
          </div>

          {/* Topic rows */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {topics.map((topic) => {
              const isChecked = selectedTopicIds.includes(topic.id);
              return (
                <label
                  key={topic.id}
                  htmlFor={`topic-checkbox-${topic.id}`}
                  className={`flex items-start gap-3.5 px-5 py-3.5 cursor-pointer select-none transition-colors ${
                    isChecked
                      ? 'bg-blue-50/50 dark:bg-blue-950/30 hover:bg-blue-50/80 dark:hover:bg-blue-950/40'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="pt-0.5">
                    <input
                      type="checkbox"
                      id={`topic-checkbox-${topic.id}`}
                      checked={isChecked}
                      onChange={() => onToggleTopic(topic.id)}
                      className="sr-only"
                    />
                    <div
                      aria-hidden="true"
                      className={`w-5 h-5 rounded-md flex items-center justify-center transition-all ${
                        isChecked
                          ? 'bg-blue-600 border border-blue-600 text-white dark:bg-blue-500 dark:border-blue-500 shadow-xs'
                          : 'border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:border-slate-400 dark:hover:border-slate-500'
                      }`}
                    >
                      {isChecked && <Check className="w-3.5 h-3.5 stroke-[3] text-white" />}
                    </div>
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-4">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
                      <span className="font-semibold text-blue-600 dark:text-blue-400 mr-1.5">
                        Mövzu {topic.id}.
                      </span>
                      <span>{topic.title}</span>
                    </div>

                    <span
                      className={`self-start sm:self-auto shrink-0 text-xs font-semibold px-2.5 py-0.5 rounded-full border transition-colors ${
                        isChecked
                          ? 'bg-blue-100/70 text-blue-800 border-blue-200 dark:bg-blue-950/80 dark:text-blue-300 dark:border-blue-800'
                          : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                      }`}
                    >
                      {topic.count} sual
                    </span>
                  </div>
                </label>
              );
            })}
          </div>

          {/* Live selected questions count footer */}
          <div className="px-5 py-3.5 bg-slate-50/80 dark:bg-slate-900/80 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-sm">
            <span className="text-slate-600 dark:text-slate-400 font-medium">
              Seçilmiş sual sayı:
            </span>
            <span className="font-extrabold text-slate-900 dark:text-white text-base">
              {selectedQuestionsCount} sual
            </span>
          </div>
        </div>
      )}

      {/* Sual sayı selector: Hamısı / 10 / 20 / 30 / 50 + Özəl */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h2 className="font-bold text-slate-900 dark:text-white text-base">
              Sual sayı
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Testdə veriləcək sualların miqdarı
          </span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2" role="radiogroup" aria-label="Sual sayı seçimi">
          {COUNT_OPTIONS.map((opt) => {
            const isSelected = countLimit === opt.value;
            // Disable if numerical option is greater than selected questions
            const isDisabled =
              selectedQuestionsCount === 0 ||
              (typeof opt.value === 'number' && selectedQuestionsCount < opt.value);

            return (
              <button
                key={String(opt.value)}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={isDisabled}
                onClick={() => onChangeCountLimit(opt.value)}
                className={`py-3 px-2 rounded-xl text-center font-semibold text-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isSelected
                    ? 'bg-blue-600 text-white dark:bg-blue-500 shadow-md shadow-blue-500/25 ring-2 ring-blue-600 dark:ring-blue-500'
                    : isDisabled
                    ? 'bg-slate-100 dark:bg-slate-800/40 text-slate-400 dark:text-slate-600 cursor-not-allowed opacity-60 border border-dashed border-slate-200 dark:border-slate-800'
                    : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
                }`}
              >
                <div>{opt.label}</div>
                {typeof opt.value === 'number' && (
                  <div className="text-[10px] font-normal opacity-80 mt-0.5">sual</div>
                )}
                {opt.value === 'custom' && (
                  <div className="text-[10px] font-normal opacity-80 mt-0.5">seçim</div>
                )}
              </button>
            );
          })}
        </div>

        {/* Custom number input when "Özəl" is selected */}
        {countLimit === 'custom' && (
          <div className="p-3.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 flex flex-wrap items-center gap-3 animate-in fade-in">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Özəl sual miqdarı:
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={customCountStr}
              onChange={(e) => handleCustomCountChange(e.target.value)}
              onBlur={handleCustomCountBlur}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !isStartDisabled) {
                  e.preventDefault();
                  handleStartAction();
                }
              }}
              placeholder="Məs. 15"
              className="w-24 py-1.5 px-3 rounded-lg text-center font-bold text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              sual (mövcud: {selectedQuestionsCount})
            </span>
          </div>
        )}

        {selectedQuestionsCount > 0 && countLimit !== 'all' && (
          <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
            Seçilmiş {selectedQuestionsCount} sual arasından təsadüfi {questionsToTake} sual seçiləcək.
          </p>
        )}
      </div>

      {/* Start Button & Helper Info */}
      <div className="space-y-4 pt-2">
        <button
          type="button"
          onClick={handleStartAction}
          disabled={isStartDisabled}
          className="w-full py-4 px-6 rounded-2xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 dark:bg-blue-500 dark:hover:bg-blue-600 text-white font-bold text-lg shadow-lg shadow-blue-600/25 hover:shadow-xl hover:shadow-blue-600/30 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none transition-all flex items-center justify-center gap-3 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/50 cursor-pointer disabled:cursor-not-allowed"
        >
          <Play className="w-5 h-5 fill-current" />
          <span>
            {isStartDisabled
              ? isRangeSet
                ? isRangeOrderError
                  ? 'Aralıq xətası'
                  : 'Sual aralığını daxil edin'
                : 'Mövzu seçin'
              : `Testə başla (${questionsToTake} sual)`}
          </span>
        </button>

        {isStartDisabled && !isRangeSet && (
          <p className="text-center text-xs text-amber-600 dark:text-amber-400 font-medium">
            Testə başlamaq üçün ən azı bir mövzu seçilməlidir.
          </p>
        )}

        {/* Feature Highlights Footer */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-100/60 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
            <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
            <span>Fisher-Yates alqoritmi ilə sual və cavabların qarışdırılması</span>
          </div>
          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-100/60 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>İmtahan zamanı ani cavab göstərmə imkanı</span>
          </div>
          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-100/60 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
            <CheckCircle2 className="w-4 h-4 text-purple-500 shrink-0" />
            <span>Səhvlərin və cavabsızların detallı analizi</span>
          </div>
        </div>
      </div>
    </div>
  );
};
