import React, { useState } from 'react';
import { Plus, Trash2, Send, CheckCircle2, AlertCircle, RotateCcw } from 'lucide-react';
import { addLocalEntry, submitEntryToGas } from '../utils/gasClient';

interface ParticipantViewProps {
  gasUrl: string;
  sessionId: string;
  onSubmitted?: () => void;
}

export const ParticipantView: React.FC<ParticipantViewProps> = ({
  gasUrl,
  sessionId,
  onSubmitted,
}) => {
  const [name, setName] = useState('');
  const [keywords, setKeywords] = useState<string[]>(['', '', '']);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedRecord, setSubmittedRecord] = useState<{
    name: string;
    keywords: string[];
    mode: 'gas' | 'local';
  } | null>(null);

  const filledKeywords = keywords.map((k) => k.trim()).filter(Boolean);
  const canAddSlot = keywords.length < 5;

  const handleKeywordChange = (index: number, value: string) => {
    setKeywords((prev) => prev.map((item, idx) => (idx === index ? value : item)));
    if (error) setError('');
  };

  const handleAddSlot = () => {
    if (keywords.length < 5) {
      setKeywords((prev) => [...prev, '']);
    }
  };

  const handleRemoveSlot = (index: number) => {
    if (keywords.length <= 3) return;
    setKeywords((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const validKeywords = keywords.map((k) => k.trim()).filter(Boolean);

    if (!trimmedName) {
      setError('이름 또는 닉네임을 입력해 주세요.');
      return;
    }
    if (validKeywords.length < 3) {
      setError('나를 표현하는 키워드를 최소 3개 이상 입력해 주세요.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      if (gasUrl.trim()) {
        await submitEntryToGas(gasUrl, {
          name: trimmedName,
          keywords: validKeywords,
          session: sessionId,
        });
        setSubmittedRecord({
          name: trimmedName,
          keywords: validKeywords,
          mode: 'gas',
        });
      } else {
        addLocalEntry(trimmedName, validKeywords, sessionId);
        setSubmittedRecord({
          name: trimmedName,
          keywords: validKeywords,
          mode: 'local',
        });
      }
      onSubmitted?.();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : '제출 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setName('');
    setKeywords(['', '', '']);
    setSubmittedRecord(null);
    setError('');
  };

  if (submittedRecord) {
    return (
      <div className="mx-auto w-full max-w-lg px-4 py-10 sm:py-16">
        <div className="rounded-2xl border border-slate-800 bg-[#121C2E] p-7 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>

          <h1 className="mt-4 text-2xl font-bold text-white">키워드 등록 완료</h1>
          <p className="mt-2 text-sm text-slate-400">
            {submittedRecord.mode === 'gas'
              ? '구글 시트에 안전하게 저장되었습니다. 진행자 화면에서 퀴즈가 곧 시작됩니다!'
              : '연습 모드(현재 브라우저)에 등록되었습니다.'}
          </p>

          <div className="mt-6 rounded-xl border border-slate-800 bg-[#0B1320] p-5 text-left">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 text-xs text-slate-400">
              <span>등록한 이름</span>
              <span className="font-semibold text-white">{submittedRecord.name}</span>
            </div>
            <div className="mt-3 space-y-2">
              <p className="text-xs text-slate-400">
                제출한 키워드 ({submittedRecord.keywords.length}개)
              </p>
              <ol className="space-y-1.5">
                {submittedRecord.keywords.map((kw, idx) => (
                  <li
                    key={idx}
                    className="flex items-center gap-3 rounded-lg bg-[#121C2E] px-3.5 py-2 text-sm text-slate-100"
                  >
                    <span className="font-mono text-xs text-amber-400 tabular-nums">
                      0{idx + 1}
                    </span>
                    <span>{kw}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetForm}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-3 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800"
          >
            <RotateCcw className="h-4 w-4" />
            <span>새로 입력하기</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-8 sm:py-12">
      <div className="mb-6">
        <p className="text-xs font-medium text-amber-400">
          참가자 제출 · {gasUrl ? `세션 ${sessionId}` : '브라우저 연습 모드'}
        </p>
        <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
          나를 표현하는 키워드 3~5개
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          진행자 화면에는 이름 없이 키워드만 공개됩니다. 다른 사람들이 나를 맞출 수 있게 재치 있는 힌트를 적어주세요.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-800 bg-[#121C2E] p-6"
      >
        <div>
          <label htmlFor="participant-name" className="block text-sm font-medium text-slate-200">
            이름 또는 닉네임 <span className="text-amber-400">*</span>
          </label>
          <input
            id="participant-name"
            type="text"
            maxLength={30}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError('');
            }}
            placeholder="예: 김민수"
            className="mt-2 w-full rounded-xl border border-slate-700 bg-[#0B1320] px-4 py-3 text-base text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400"
          />
        </div>

        <div className="mt-6">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-200">
              나에 관한 키워드 <span className="text-amber-400">*</span>
            </span>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {filledKeywords.length} / 5개 입력됨 (최소 3개)
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            예시: 아이스 아메리카노, 고양이 집사, 주말 등산, 민트초코, 일본어 공부
          </p>

          <div className="mt-3.5 space-y-2.5">
            {keywords.map((kw, index) => (
              <div key={index} className="flex items-center gap-2">
                <span className="w-6 shrink-0 text-center font-mono text-xs font-semibold text-slate-400 tabular-nums">
                  {index + 1}
                </span>
                <input
                  type="text"
                  maxLength={40}
                  value={kw}
                  onChange={(e) => handleKeywordChange(index, e.target.value)}
                  placeholder={
                    index < 3
                      ? `필수 키워드 ${index + 1}`
                      : `선택 키워드 ${index + 1}`
                  }
                  className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-[#0B1320] px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400"
                />
                {index >= 3 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveSlot(index)}
                    aria-label={`키워드 ${index + 1} 삭제`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-700 text-slate-400 transition-colors hover:border-rose-500/40 hover:bg-rose-950/30 hover:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {canAddSlot && (
            <button
              type="button"
              onClick={handleAddSlot}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-700 py-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-amber-400/60 hover:text-amber-300"
            >
              <Plus className="h-4 w-4" />
              <span>키워드 추가하기 ({keywords.length}/5)</span>
            </button>
          )}
        </div>

        {error && (
          <div className="mt-5 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-950/40 px-4 py-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          <span>{submitting ? '전송하는 중...' : '키워드 제출하기'}</span>
        </button>
      </form>
    </div>
  );
};
