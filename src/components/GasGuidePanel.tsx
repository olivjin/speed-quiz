import React, { useState } from 'react';
import { Check, Copy, Link2, CheckCircle2, AlertCircle, ExternalLink } from 'lucide-react';
import { GAS_CODE_GS } from '../constants/gasCode';
import { isValidGasUrl, pingGas } from '../utils/gasClient';

interface GasGuidePanelProps {
  gasUrl: string;
  sessionId: string;
  onSaveConfig: (url: string, session: string) => void;
  onSwitchToHost: () => void;
}

export const GasGuidePanel: React.FC<GasGuidePanelProps> = ({
  gasUrl,
  sessionId,
  onSaveConfig,
  onSwitchToHost,
}) => {
  const [urlInput, setUrlInput] = useState(gasUrl);
  const [sessionInput, setSessionInput] = useState(sessionId || 'default');
  const [copiedCode, setCopiedCode] = useState(false);
  const [testState, setTestState] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [testMessage, setTestMessage] = useState('');

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(GAS_CODE_GS);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Fallback
    }
  };

  const handleSaveAndTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedUrl = urlInput.trim();
    const cleanedSession = sessionInput.trim() || 'default';

    if (!cleanedUrl) {
      onSaveConfig('', cleanedSession);
      setTestState('idle');
      setTestMessage('연습 모드(브라우저 저장)로 전환되었습니다.');
      return;
    }

    if (!isValidGasUrl(cleanedUrl)) {
      setTestState('error');
      setTestMessage('올바른 Google Apps Script 웹 앱 URL(/exec) 형식이 아닙니다.');
      return;
    }

    onSaveConfig(cleanedUrl, cleanedSession);
    setTestState('testing');
    setTestMessage('');

    try {
      const res = await pingGas(cleanedUrl);
      if (res.ok) {
        setTestState('success');
        setTestMessage(
          `연결 성공 · 시트 '${res.sheetName || '응답'}' 확인됨 (현재 ${res.rowCount ?? 0}건 저장)`
        );
      } else {
        setTestState('error');
        setTestMessage(res.error || '응답을 확인할 수 없습니다.');
      }
    } catch (err) {
      setTestState('error');
      setTestMessage(
        err instanceof Error
          ? `연결 실패: ${err.message} (배포 시 액세스 권한을 '모든 사용자'로 설정했는지 확인하세요)`
          : '연결에 실패했습니다.'
      );
    }
  };

  const steps = [
    {
      num: '01',
      title: '새 구글 스프레드시트 만들기',
      desc: 'Google Drive에서 새 스프레드시트를 생성합니다. 시트 탭이나 첫 줄 헤더는 code.gs가 자동으로 생성하므로 비워 두어도 됩니다.',
    },
    {
      num: '02',
      title: 'Apps Script 편집기 열기',
      desc: '상단 메뉴에서 [확장 프로그램] → [Apps Script]를 클릭하고, 기본으로 있는 Code.gs 내용을 모두 지운 뒤 아래 코드를 붙여넣습니다.',
    },
    {
      num: '03',
      title: '웹 앱으로 배포하기',
      desc: '우측 상단 [배포] → [새 배포]를 누르고 유형에서 [웹 앱]을 선택합니다.',
    },
    {
      num: '04',
      title: '실행 및 액세스 권한 설정 (필수)',
      desc: '다음 사용자 권한으로 실행: "나" / 액세스 권한이 있는 사용자: "모든 사용자"로 선택한 뒤 [배포]를 누르고 권한을 승인합니다.',
    },
    {
      num: '05',
      title: '웹 앱 URL 연결 및 링크 공유',
      desc: '발급된 https://script.google.com/macros/s/.../exec 주소를 위 입력란에 넣고 저장한 뒤, 참가자 링크를 공유하세요.',
    },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-2 border-b border-slate-800 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-amber-400">Google Apps Script 백엔드 연동</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            구글 시트 설정 및 code.gs 가이드
          </h1>
        </div>
        <button
          type="button"
          onClick={onSwitchToHost}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0"
        >
          진행자 화면으로 이동
        </button>
      </div>

      {/* GAS URL Connection Form */}
      <section className="mb-10 rounded-xl border border-slate-800 bg-[#121C2E] p-6">
        <h2 className="text-lg font-semibold text-white">1. 웹 앱 URL 연결하기</h2>
        <p className="mt-1 text-sm text-slate-400">
          GAS 웹 앱 URL을 저장하면 참가자 공유 링크에 자동으로 포함되어 참가자 폰에서도 별도 설정 없이 바로 제출할 수 있습니다.
        </p>

        <form onSubmit={handleSaveAndTest} className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-8">
            <label htmlFor="gas-url-input" className="mb-1.5 block text-xs font-medium text-slate-300">
              GAS 웹 앱 URL (비워두면 브라우저 연습 모드로 동작)
            </label>
            <div className="relative">
              <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="gas-url-input"
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full rounded-lg border border-slate-700 bg-[#0B1320] py-2.5 pl-10 pr-4 text-sm text-slate-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="session-id-input" className="mb-1.5 block text-xs font-medium text-slate-300">
              세션 코드
            </label>
            <input
              id="session-id-input"
              type="text"
              value={sessionInput}
              onChange={(e) => setSessionInput(e.target.value)}
              placeholder="default"
              className="w-full rounded-lg border border-slate-700 bg-[#0B1320] px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400"
            />
          </div>

          <div className="flex items-end md:col-span-2">
            <button
              type="submit"
              disabled={testState === 'testing'}
              className="w-full rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-300 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {testState === 'testing' ? '확인 중...' : '저장 및 테스트'}
            </button>
          </div>
        </form>

        {testMessage && (
          <div
            className={`mt-4 flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm ${
              testState === 'success'
                ? 'border-emerald-500/30 bg-emerald-950/40 text-emerald-200'
                : testState === 'error'
                  ? 'border-rose-500/30 bg-rose-950/40 text-rose-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            {testState === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            )}
            <span>{testMessage}</span>
          </div>
        )}
      </section>

      {/* Google Sheet Checklist */}
      <section className="mb-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">2. 구글 시트에서 해야 할 일</h2>
          <a
            href="https://sheets.new"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 hover:text-amber-300"
          >
            새 구글 시트 바로 열기
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
          {steps.map((step) => (
            <div
              key={step.num}
              className="rounded-xl border border-slate-800 bg-[#121C2E] p-4"
            >
              <span className="font-mono text-xs font-semibold text-amber-400 tabular-nums">
                {step.num}
              </span>
              <h3 className="mt-2 text-sm font-semibold text-white">{step.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Code.gs Block */}
      <section className="rounded-xl border border-slate-800 bg-[#121C2E]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-white">3. Apps Script 코드 (code.gs)</h2>
            <p className="text-xs text-slate-400">
              동시 접속 잠금(LockService)과 시트 자동 초기화가 포함되어 있습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-100 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            {copiedCode ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span>복사 완료</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>code.gs 전체 복사</span>
              </>
            )}
          </button>
        </div>

        <pre className="max-h-[460px] overflow-auto p-5 font-mono text-xs leading-relaxed text-slate-300">
          <code>{GAS_CODE_GS}</code>
        </pre>
      </section>
    </div>
  );
};
