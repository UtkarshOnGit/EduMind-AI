import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  FileText,
  Search,
  Copy,
  Check,
  Clock,
  Download,
  List,
  AlignLeft,
  Loader2,
  Play,
  X,
  Sparkles
} from 'lucide-react';

/**
 * Format seconds into MM:SS
 */
const formatSeconds = (sec) => {
  if (sec === undefined || sec === null || isNaN(sec)) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

export default function LectureTranscript({
  transcriptBlocks = [],
  loading = false,
  currentTime = 0,
  onSeek,
  lectureTitle = 'Lecture',
  lectureStatus = 'processed'
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState('segments'); // 'segments' | 'paragraph'
  const [copied, setCopied] = useState(false);
  const [followPlayback, setFollowPlayback] = useState(true);

  const activeBlockRef = useRef(null);
  const scrollContainerRef = useRef(null);

  // Determine current active block based on video currentTime
  const activeBlockIndex = useMemo(() => {
    if (!transcriptBlocks || transcriptBlocks.length === 0) return -1;
    return transcriptBlocks.findIndex(
      (b) => currentTime >= b.startTime && currentTime <= (b.endTime + 0.5)
    );
  }, [transcriptBlocks, currentTime]);

  // Auto-scroll to active block if followPlayback is enabled
  useEffect(() => {
    if (followPlayback && activeBlockRef.current && scrollContainerRef.current) {
      activeBlockRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest'
      });
    }
  }, [activeBlockIndex, followPlayback]);

  // Filter blocks based on search
  const filteredBlocks = useMemo(() => {
    if (!searchTerm.trim()) return transcriptBlocks;
    const term = searchTerm.toLowerCase();
    return transcriptBlocks.filter((b) => b.text.toLowerCase().includes(term));
  }, [transcriptBlocks, searchTerm]);

  // Full transcript text for copying / downloading
  const fullTranscriptText = useMemo(() => {
    if (!transcriptBlocks || transcriptBlocks.length === 0) return '';
    return transcriptBlocks.map((b) => `[${formatSeconds(b.startTime)}] ${b.text}`).join('\n\n');
  }, [transcriptBlocks]);

  const handleCopy = async () => {
    if (!fullTranscriptText) return;
    try {
      await navigator.clipboard.writeText(fullTranscriptText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.warn('Failed to copy transcript:', err);
    }
  };

  const handleDownload = () => {
    if (!fullTranscriptText) return;
    const blob = new Blob([`${lectureTitle}\nLecture Transcript\n\n${fullTranscriptText}`], {
      type: 'text/plain;charset=utf-8'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${lectureTitle.replace(/[^a-zA-Z0-9_-]/g, '_')}_transcript.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Helper to highlight matching text
  const highlightMatch = (text, term) => {
    if (!term.trim()) return text;
    const regex = new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    const parts = text.split(regex);
    return parts.map((part, i) =>
      regex.test(part) ? (
        <mark key={i} className="bg-amber-400/30 text-amber-200 px-0.5 rounded font-semibold">
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  return (
    <div className="bg-slate-900/60 rounded-2xl border border-slate-800 p-5 shadow-sm flex flex-col gap-4">
      {/* Top Header & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-white flex items-center gap-2">
              <span>Interactive Transcript</span>
              {transcriptBlocks.length > 0 && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-indigo-300 border border-slate-700">
                  {transcriptBlocks.length} segments
                </span>
              )}
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Automated AI speech-to-text transcript. Click any line to jump to that moment in the video.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 self-end sm:self-center">
          {/* Mode Switcher */}
          <div className="flex items-center bg-slate-950/80 p-0.5 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('segments')}
              className={`p-1.5 rounded-md text-xs transition-colors ${
                viewMode === 'segments'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Timestamped Segments"
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('paragraph')}
              className={`p-1.5 rounded-md text-xs transition-colors ${
                viewMode === 'paragraph'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Continuous Reader Mode"
            >
              <AlignLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Copy Button */}
          <button
            type="button"
            onClick={handleCopy}
            disabled={transcriptBlocks.length === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700/80 transition-colors disabled:opacity-40"
            title="Copy entire transcript to clipboard"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400 text-[11px]">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span className="text-[11px]">Copy</span>
              </>
            )}
          </button>

          {/* Download TXT Button */}
          <button
            type="button"
            onClick={handleDownload}
            disabled={transcriptBlocks.length === 0}
            className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700/80 transition-colors disabled:opacity-40"
            title="Download transcript as text file"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Search and Follow Controls Bar */}
      {transcriptBlocks.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search words in transcript..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full text-xs pl-8 pr-7 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800 text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-0.5"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Follow Video Toggle */}
          <button
            type="button"
            onClick={() => setFollowPlayback(!followPlayback)}
            className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border transition-all cursor-pointer ${
              followPlayback
                ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-300 font-medium'
                : 'bg-slate-950/60 border-slate-800 text-slate-400'
            }`}
            title="Auto-scroll to current speaking point as video plays"
          >
            <span className={`w-2 h-2 rounded-full ${followPlayback ? 'bg-indigo-400 animate-pulse' : 'bg-slate-600'}`} />
            <span className="text-[11px]">Sync with Video</span>
          </button>
        </div>
      )}

      {/* Transcript Body */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-12 gap-2 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
          <span className="text-xs">Loading lecture transcript...</span>
        </div>
      ) : lectureStatus === 'processing' ? (
        <div className="text-center py-10 px-4 rounded-xl border border-dashed border-amber-500/30 bg-amber-500/5 text-amber-300 text-xs flex flex-col items-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
          <span className="font-semibold text-sm">Transcription in Progress</span>
          <p className="text-slate-400 max-w-sm text-[11px] leading-relaxed">
            Groq Whisper AI is transcribing the audio track into timestamped blocks. This usually takes less than a minute.
          </p>
        </div>
      ) : transcriptBlocks.length === 0 ? (
        <div className="text-center py-10 text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
          <FileText className="w-8 h-8 text-slate-600 mx-auto mb-2" />
          <span>No transcript available for this lecture recording.</span>
        </div>
      ) : viewMode === 'segments' ? (
        /* Timestamped Segments View */
        <div
          ref={scrollContainerRef}
          className="space-y-1.5 max-h-[360px] overflow-y-auto pr-1 select-text scroll-smooth"
        >
          {filteredBlocks.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400">
              No matching lines found for "{searchTerm}".
            </div>
          ) : (
            filteredBlocks.map((block) => {
              const isCurrent = activeBlockIndex === block.blockIndex;
              return (
                <div
                  key={block._id || block.blockIndex}
                  ref={isCurrent ? activeBlockRef : null}
                  onClick={() => onSeek && onSeek(block.startTime)}
                  className={`group flex items-start gap-3 p-2.5 rounded-xl border transition-all cursor-pointer ${
                    isCurrent
                      ? 'bg-indigo-600/15 border-indigo-500/40 text-white shadow-xs'
                      : 'bg-slate-950/40 border-slate-800/60 hover:bg-slate-900/80 hover:border-slate-700 text-slate-300'
                  }`}
                >
                  {/* Timestamp Badge */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onSeek) onSeek(block.startTime);
                    }}
                    className={`shrink-0 inline-flex items-center gap-1 font-mono text-[11px] px-2 py-0.5 rounded-md border transition-colors ${
                      isCurrent
                        ? 'bg-indigo-600 text-white border-indigo-500 font-bold shadow-xs'
                        : 'bg-slate-900 text-indigo-400 border-slate-700/80 group-hover:bg-indigo-600 group-hover:text-white group-hover:border-indigo-500 font-medium'
                    }`}
                    title={`Jump to ${formatSeconds(block.startTime)}`}
                  >
                    <Play className="w-2.5 h-2.5 fill-current" />
                    <span>{formatSeconds(block.startTime)}</span>
                  </button>

                  {/* Transcript Line */}
                  <p className="text-xs leading-relaxed flex-1 select-text">
                    {highlightMatch(block.text, searchTerm)}
                  </p>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* Continuous Paragraph Reader View */
        <div
          ref={scrollContainerRef}
          className="max-h-[360px] overflow-y-auto pr-2 bg-slate-950/40 rounded-xl p-4 border border-slate-800/80 leading-relaxed text-xs text-slate-300 space-y-3 select-text"
        >
          {filteredBlocks.map((block) => {
            const isCurrent = activeBlockIndex === block.blockIndex;
            return (
              <span
                key={block._id || block.blockIndex}
                ref={isCurrent ? activeBlockRef : null}
                onClick={() => onSeek && onSeek(block.startTime)}
                className={`cursor-pointer transition-colors px-1 py-0.5 rounded ${
                  isCurrent
                    ? 'bg-indigo-600/25 text-white font-medium border-b border-indigo-400'
                    : 'hover:bg-slate-800/70 hover:text-white'
                }`}
                title={`Click to jump to ${formatSeconds(block.startTime)}`}
              >
                {highlightMatch(block.text, searchTerm)}{' '}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

