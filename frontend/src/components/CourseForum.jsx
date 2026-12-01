import React, { useState, useEffect, useRef, useCallback } from 'react';
import api from '../services/api';
import {
  MessageSquare,
  Send,
  Pin,
  PinOff,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Sparkles,
  ShieldCheck,
  User,
  Clock,
  ChevronDown,
  ChevronUp,
  Megaphone
} from 'lucide-react';

export default function CourseForum({
  courseId,
  courseTitle = 'Course',
  courseCode = '',
  isProfessor = false,
  currentUser = null
}) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sending, setSending] = useState(false);
  const [inputContent, setInputContent] = useState('');
  const [postAsPinned, setPostAsPinned] = useState(false);

  // Action states
  const [deletingId, setDeletingId] = useState(null);
  const [pinningId, setPinningId] = useState(null);
  const [showAllPinned, setShowAllPinned] = useState(false);
  const [toast, setToast] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null); // { id, isSelf }

  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const textareaRef = useRef(null);
  const isInitialLoad = useRef(true);

  // Auto-clear toasts
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3500);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  // Fetch forum messages
  const fetchMessages = useCallback(
    async (isBackground = false) => {
      if (!courseId) return;
      if (!isBackground) setRefreshing(true);

      try {
        const res = await api.get(`/courses/${courseId}/forum`);
        if (res.data?.success) {
          const newMessages = res.data.data || [];
          setMessages(newMessages);

          // On initial load, scroll to bottom
          if (isInitialLoad.current) {
            isInitialLoad.current = false;
            setTimeout(() => {
              messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
            }, 100);
          }
        }
      } catch (err) {
        console.warn('Failed to load forum messages:', err);
        if (!isBackground) {
          setToast({
            type: 'error',
            text: err.response?.data?.message || 'Failed to fetch discussion messages'
          });
        }
      } finally {
        setLoading(false);
        if (!isBackground) setRefreshing(false);
      }
    },
    [courseId]
  );

  // Initial fetch and auto-polling every 4 seconds
  useEffect(() => {
    isInitialLoad.current = true;
    setLoading(true);
    fetchMessages(false);

    const interval = setInterval(() => {
      fetchMessages(true);
    }, 4000);

    return () => clearInterval(interval);
  }, [fetchMessages]);

  // Send message
  const handleSendMessage = async (e) => {
    if (e) e.preventDefault();
    const content = inputContent.trim();
    if (!content || sending) return;

    try {
      setSending(true);
      const payload = {
        content,
        isPinned: isProfessor && postAsPinned
      };

      const res = await api.post(`/courses/${courseId}/forum`, payload);
      if (res.data?.success) {
        const createdMsg = res.data.data;
        setMessages((prev) => [...prev, createdMsg]);
        setInputContent('');
        setPostAsPinned(false);

        // Scroll to bottom
        setTimeout(() => {
          messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 80);
      }
    } catch (err) {
      console.error('Failed to send forum message:', err);
      setToast({
        type: 'error',
        text: err.response?.data?.message || 'Failed to send message. Please try again.'
      });
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  // Keyboard shortcut: Enter to send, Shift+Enter for newline
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Delete message
  const handleDeleteMessage = async (messageId) => {
    try {
      setDeletingId(messageId);
      const res = await api.delete(`/courses/${courseId}/forum/${messageId}`);
      if (res.data?.success) {
        setMessages((prev) => prev.filter((m) => m._id !== messageId));
        setToast({
          type: 'success',
          text: 'Message deleted'
        });
      }
    } catch (err) {
      console.error('Failed to delete message:', err);
      setToast({
        type: 'error',
        text: err.response?.data?.message || 'Failed to delete message'
      });
    } finally {
      setDeletingId(null);
      setDeleteConfirm(null);
    }
  };

  // Toggle Pin message (Professor only)
  const handleTogglePin = async (messageId) => {
    if (!isProfessor) return;
    try {
      setPinningId(messageId);
      const res = await api.patch(`/courses/${courseId}/forum/${messageId}/pin`);
      if (res.data?.success) {
        const updatedMsg = res.data.data;
        setMessages((prev) =>
          prev.map((m) => (m._id === messageId ? updatedMsg : m))
        );
        setToast({
          type: 'success',
          text: updatedMsg.isPinned ? 'Message pinned as announcement' : 'Message unpinned'
        });
      }
    } catch (err) {
      console.error('Failed to toggle pin:', err);
      setToast({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update pin status'
      });
    } finally {
      setPinningId(null);
    }
  };

  // Pinned announcements list
  const pinnedMessages = messages.filter((m) => m.isPinned);

  // Format date helper
  const formatMessageTime = (isoDate) => {
    if (!isoDate) return '';
    const d = new Date(isoDate);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();

    const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (isToday) {
      return `Today at ${timeStr}`;
    }
    return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} at ${timeStr}`;
  };

  return (
    <div className="w-full bg-slate-900/60 rounded-2xl border border-slate-800 shadow-xl flex flex-col h-[760px] overflow-hidden relative">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`absolute top-4 right-4 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-lg transition-all border animate-in fade-in slide-in-from-top-2 ${
            toast.type === 'error'
              ? 'bg-rose-950/90 text-rose-200 border-rose-800/80'
              : 'bg-emerald-950/90 text-emerald-200 border-emerald-800/80'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="absolute inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700/80 rounded-2xl p-5 max-w-sm w-full shadow-2xl">
            <div className="flex items-center gap-3 text-red-400 mb-2">
              <div className="w-9 h-9 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
                <Trash2 className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-bold text-white">
                {deleteConfirm.isSelf ? 'Unsend this message?' : 'Delete message from forum?'}
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              {deleteConfirm.isSelf
                ? 'This message will be permanently removed for everyone in the course.'
                : 'As the instructor, you are removing this message from the course forum. This action cannot be undone.'}
            </p>
            <div className="flex items-center justify-end gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteMessage(deleteConfirm.id)}
                disabled={deletingId === deleteConfirm.id}
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-red-600 hover:bg-red-500 transition cursor-pointer flex items-center gap-1.5 shadow-md shadow-red-600/25"
              >
                {deletingId === deleteConfirm.id ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Delete</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="p-4 border-b border-slate-800/80 bg-slate-900/90 backdrop-blur-md flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600/30 to-violet-600/30 border border-indigo-500/30 text-indigo-400 flex items-center justify-center shadow-inner">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white leading-tight">
                Course Discussion Forum
              </h2>
              {courseCode && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-indigo-300 border border-slate-700 font-semibold">
                  {courseCode}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              All enrolled students & instructor can discuss and share updates
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {pinnedMessages.length > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-semibold">
              <Pin className="w-3 h-3 fill-amber-400/20" />
              <span>{pinnedMessages.length} Pinned</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => fetchMessages(false)}
            disabled={refreshing}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 border border-transparent hover:border-slate-700 transition cursor-pointer"
            title="Refresh discussion"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-indigo-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Pinned Announcements Banner (if any) */}
      {pinnedMessages.length > 0 && (
        <div className="bg-amber-950/25 border-b border-amber-500/20 px-4 py-3 shrink-0">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 text-amber-400 text-xs font-bold">
              <Megaphone className="w-3.5 h-3.5" />
              <span>PINNED ANNOUNCEMENTS</span>
            </div>
            {pinnedMessages.length > 1 && (
              <button
                type="button"
                onClick={() => setShowAllPinned((prev) => !prev)}
                className="text-[11px] text-amber-300 hover:text-amber-200 flex items-center gap-1 font-medium cursor-pointer"
              >
                <span>{showAllPinned ? 'Show latest' : `View all (${pinnedMessages.length})`}</span>
                {showAllPinned ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            )}
          </div>

          {/* List of Pinned items */}
          <div className="space-y-2">
            {(showAllPinned ? pinnedMessages : [pinnedMessages[pinnedMessages.length - 1]]).map(
              (pmsg) => (
                <div
                  key={pmsg._id}
                  className="p-2.5 rounded-xl bg-slate-900/80 border border-amber-500/30 flex items-start justify-between gap-3 shadow-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-xs font-semibold text-amber-200">
                        {pmsg.sender?.name || 'Instructor'}
                      </span>
                      {pmsg.sender?.role === 'professor' && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-semibold">
                          Instructor
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Clock className="w-2.5 h-2.5" /> {formatMessageTime(pmsg.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-200 whitespace-pre-wrap break-words leading-relaxed font-normal">
                      {pmsg.content}
                    </p>
                  </div>

                  {isProfessor && (
                    <button
                      type="button"
                      onClick={() => handleTogglePin(pmsg._id)}
                      disabled={pinningId === pmsg._id}
                      className="p-1 rounded-lg text-amber-400 hover:text-amber-300 hover:bg-amber-500/10 transition cursor-pointer shrink-0"
                      title="Unpin announcement"
                    >
                      <PinOff className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* Messages Timeline */}
      <div
        ref={messagesContainerRef}
        className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar"
      >
        {loading ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-indigo-400" />
            <span className="text-xs">Loading course discussions...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4 py-8">
            <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mb-3">
              <MessageSquare className="w-7 h-7" />
            </div>
            <h3 className="text-sm font-bold text-white">No discussions yet</h3>
            <p className="text-xs text-slate-400 max-w-sm mt-1 leading-relaxed">
              Be the first to say hello or ask a question! All enrolled students and instructors will see your message.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isSelf = msg.sender?._id === currentUser?._id;
            const isSenderProfessor = msg.sender?.role === 'professor';
            const canDelete = isProfessor || isSelf;

            return (
              <div
                key={msg._id}
                className={`group relative flex items-start gap-3 transition-colors rounded-xl p-2.5 -mx-2 ${
                  msg.isPinned
                    ? 'bg-amber-500/5 border border-amber-500/25'
                    : 'hover:bg-slate-800/30'
                } ${isSelf ? 'border-l-2 border-l-indigo-500/50' : ''}`}
              >
                {/* Sender Avatar */}
                <div
                  className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center font-bold text-xs uppercase shadow-sm border ${
                    isSenderProfessor
                      ? 'bg-gradient-to-tr from-indigo-600 to-purple-600 border-indigo-400/40 text-white'
                      : isSelf
                      ? 'bg-indigo-600/30 border-indigo-500/40 text-indigo-300'
                      : 'bg-slate-800 border-slate-700 text-slate-300'
                  }`}
                >
                  {msg.sender?.name?.charAt(0) || 'U'}
                </div>

                {/* Content Body */}
                <div className="min-w-0 flex-1">
                  {/* Sender Name & Meta */}
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="text-xs font-semibold text-slate-200">
                      {msg.sender?.name || 'Unknown User'}
                    </span>

                    {/* Role Badges */}
                    {isSenderProfessor && (
                      <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 font-semibold">
                        <ShieldCheck className="w-2.5 h-2.5 text-indigo-400" />
                        <span>Instructor</span>
                      </span>
                    )}

                    {!isSenderProfessor && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-800 text-slate-400 border border-slate-700 font-medium">
                        Student
                      </span>
                    )}

                    {isSelf && (
                      <span className="text-[10px] font-semibold text-indigo-400">
                        (You)
                      </span>
                    )}

                    {/* Pinned Tag */}
                    {msg.isPinned && (
                      <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-semibold">
                        <Pin className="w-2.5 h-2.5 fill-amber-300" />
                        <span>Pinned</span>
                      </span>
                    )}

                    {/* Timestamp */}
                    <span className="text-[10px] text-slate-500 flex items-center gap-1 ml-auto sm:ml-0">
                      <Clock className="w-2.5 h-2.5" />
                      {formatMessageTime(msg.createdAt)}
                    </span>
                  </div>

                  {/* Message Text */}
                  <div className="text-xs text-slate-200 whitespace-pre-wrap break-words leading-relaxed font-normal selection:bg-indigo-500/30">
                    {msg.content}
                  </div>
                </div>

                {/* Floating Actions on Hover / Mobile */}
                <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 shrink-0 self-start bg-slate-900/90 border border-slate-700/80 rounded-lg p-0.5 shadow-md">
                  {/* Pin / Unpin Button (Professor only) */}
                  {isProfessor && (
                    <button
                      type="button"
                      onClick={() => handleTogglePin(msg._id)}
                      disabled={pinningId === msg._id}
                      className={`p-1.5 rounded-md transition cursor-pointer ${
                        msg.isPinned
                          ? 'text-amber-400 hover:bg-amber-500/10'
                          : 'text-slate-400 hover:text-amber-400 hover:bg-slate-800'
                      }`}
                      title={msg.isPinned ? 'Unpin message' : 'Pin as announcement'}
                    >
                      {pinningId === msg._id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : msg.isPinned ? (
                        <PinOff className="w-3.5 h-3.5" />
                      ) : (
                        <Pin className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}

                  {/* Delete Button (Self or Professor) */}
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => setDeleteConfirm({ id: msg._id, isSelf })}
                      disabled={deletingId === msg._id}
                      className="p-1.5 rounded-md text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                      title={
                        isSelf
                          ? 'Unsend your message'
                          : 'Delete message (Instructor permission)'
                      }
                    >
                      {deletingId === msg._id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-red-400" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Composer */}
      <div className="p-3 border-t border-slate-800/80 bg-slate-900/95 backdrop-blur-md shrink-0">
        <form onSubmit={handleSendMessage} className="space-y-2">
          {/* Professor Quick Announcement Toggle */}
          {isProfessor && (
            <div className="flex items-center justify-between text-xs px-1">
              <label className="flex items-center gap-2 cursor-pointer text-slate-400 hover:text-amber-300 transition-colors select-none">
                <input
                  type="checkbox"
                  checked={postAsPinned}
                  onChange={(e) => setPostAsPinned(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-800 text-amber-500 focus:ring-amber-500/40 w-3.5 h-3.5 cursor-pointer"
                />
                <span className="flex items-center gap-1 font-medium text-[11px]">
                  <Pin className="w-3 h-3 text-amber-400" />
                  Post as pinned announcement
                </span>
              </label>

              <span className="text-[10px] text-slate-500">
                Press <strong>Enter</strong> to send, <strong>Shift+Enter</strong> for newline
              </span>
            </div>
          )}

          <div className="relative flex items-end gap-2 bg-slate-800/90 rounded-xl border border-slate-700/80 focus-within:border-indigo-500/60 focus-within:ring-2 focus-within:ring-indigo-500/20 transition-all p-1.5">
            <textarea
              ref={textareaRef}
              rows={2}
              value={inputContent}
              onChange={(e) => setInputContent(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                isProfessor
                  ? `Post an update or reply to students in #${courseCode}...`
                  : `Discuss or ask a question in #${courseCode}...`
              }
              className="w-full bg-transparent text-xs text-white placeholder-slate-500 focus:outline-none resize-none px-2 py-1.5 max-h-32 custom-scrollbar"
              disabled={sending}
            />

            <button
              type="submit"
              disabled={!inputContent.trim() || sending}
              className={`p-2.5 rounded-lg text-white font-medium transition-all cursor-pointer flex items-center justify-center shrink-0 ${
                !inputContent.trim() || sending
                  ? 'bg-slate-700/50 text-slate-500 cursor-not-allowed'
                  : postAsPinned
                  ? 'bg-amber-600 hover:bg-amber-500 shadow-md shadow-amber-600/30 active:scale-95'
                  : 'bg-indigo-600 hover:bg-indigo-500 shadow-md shadow-indigo-600/30 active:scale-95'
              }`}
              title="Send message"
            >
              {sending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

