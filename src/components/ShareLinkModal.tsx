import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, X } from 'lucide-react';

interface ShareLinkModalProps {
  isOpen: boolean;
  onClose: () => void;
  shareUrl: string;
  hasGasUrl: boolean;
  sessionId: string;
}

export const ShareLinkModal: React.FC<ShareLinkModalProps> = ({
  isOpen,
  onClose,
  shareUrl,
  hasGasUrl,
  sessionId,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#121C2E] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="share-modal-title" className="text-lg font-bold text-white">
              참가자 키워드 입력 링크
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              세션 {sessionId} · {hasGasUrl ? 'Google 시트 실시간 연동' : '브라우저 연습 모드'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 flex flex-col items-center rounded-xl bg-white p-6">
          <QRCodeSVG value={shareUrl} size={184} level="M" includeMargin={false} />
          <p className="mt-3 text-xs font-medium text-slate-600">
            카메라로 QR을 스캔해 바로 키워드를 입력하세요
          </p>
        </div>

        {!hasGasUrl && (
          <p className="mt-4 rounded-lg border border-amber-500/30 bg-amber-950/40 px-3.5 py-2.5 text-xs leading-relaxed text-amber-200">
            현재 연습 모드입니다. 다른 사람의 스마트폰에서 제출한 내용을 받으려면 먼저 GAS 연동 가이드에서 웹 앱 URL을 연결하세요.
          </p>
        )}

        <div className="mt-4 flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={shareUrl}
            onClick={(e) => (e.target as HTMLInputElement).select()}
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#0B1320] px-3 py-2.5 font-mono text-xs text-slate-300 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>복사됨</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>링크 복사</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
