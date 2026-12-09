/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { Share2 } from 'lucide-react';
import { AppTab } from './types/quiz';
import {
  DEFAULT_GAS_URL,
  getSavedGasUrl,
  getSavedSessionId,
  saveGasUrl,
  saveSessionId,
} from './utils/gasClient';
import { HostView } from './components/HostView';
import { ParticipantView } from './components/ParticipantView';
import { GasGuidePanel } from './components/GasGuidePanel';
import { ShareLinkModal } from './components/ShareLinkModal';

export default function App() {
  const initialParams = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get('mode');
    const gasParam = params.get('gas');
    const sessionParam = params.get('session');
    return {
      tab: (modeParam === 'join' ? 'join' : modeParam === 'guide' ? 'guide' : 'host') as AppTab,
      gas: gasParam ? gasParam.trim() : getSavedGasUrl(),
      session: sessionParam ? sessionParam.trim() : getSavedSessionId(),
      isParticipantLink: modeParam === 'join',
    };
  }, []);

  const [activeTab, setActiveTab] = useState<AppTab>(initialParams.tab);
  const [gasUrl, setGasUrl] = useState<string>(initialParams.gas);
  const [sessionId, setSessionId] = useState<string>(initialParams.session);
  const [shareOpen, setShareOpen] = useState(false);

  // Sync URL query gas/session into localStorage if provided via shared link
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const gasParam = params.get('gas');
    const sessionParam = params.get('session');
    if (gasParam) saveGasUrl(gasParam);
    if (sessionParam) saveSessionId(sessionParam);
  }, []);

  const handleSaveConfig = (nextUrl: string, nextSession: string) => {
    setGasUrl(nextUrl);
    setSessionId(nextSession);
    saveGasUrl(nextUrl);
    saveSessionId(nextSession);
  };

  const shareUrl = useMemo(() => {
    const base = `${window.location.origin}${window.location.pathname}`;
    const params = new URLSearchParams();
    params.set('mode', 'join');
    if (sessionId && sessionId !== 'default') {
      params.set('session', sessionId);
    }
    if (gasUrl.trim() && gasUrl.trim() !== DEFAULT_GAS_URL) {
      params.set('gas', gasUrl.trim());
    }
    return `${base}?${params.toString()}`;
  }, [gasUrl, sessionId]);

  return (
    <div className="flex min-h-screen flex-col bg-[#0B1320] text-slate-100">
      {/* Three-Zone Top Bar */}
      <header className="border-b border-slate-800/90 bg-[#0B1320]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('host')}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            키워드 스피드 퀴즈
          </button>

          {/* Zone 2: Concise single-line nav links */}
          <nav className="flex items-center gap-5 sm:gap-7">
            <button
              type="button"
              onClick={() => setActiveTab('host')}
              className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'host'
                  ? 'border-amber-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              진행자 화면
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('join')}
              className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'join'
                  ? 'border-amber-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              참가자 입력
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('guide')}
              className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'guide'
                  ? 'border-amber-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              GAS 설정 · code.gs
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="hidden shrink-0 sm:flex">
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap shrink-0"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>참가 링크 공유</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {activeTab === 'host' && (
          <HostView
            gasUrl={gasUrl}
            sessionId={sessionId}
            onOpenShare={() => setShareOpen(true)}
            onOpenGuide={() => setActiveTab('guide')}
            onOpenJoin={() => setActiveTab('join')}
          />
        )}

        {activeTab === 'join' && (
          <ParticipantView gasUrl={gasUrl} sessionId={sessionId} />
        )}

        {activeTab === 'guide' && (
          <GasGuidePanel
            gasUrl={gasUrl}
            sessionId={sessionId}
            onSaveConfig={handleSaveConfig}
            onSwitchToHost={() => setActiveTab('host')}
          />
        )}
      </main>

      <ShareLinkModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        shareUrl={shareUrl}
        hasGasUrl={Boolean(gasUrl.trim())}
        sessionId={sessionId}
      />
    </div>
  );
}
