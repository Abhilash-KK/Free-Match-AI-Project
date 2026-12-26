/* eslint-disable */
import React, { useEffect, useRef, useState } from 'react';
import {
  Video,
  PhoneOff,
  AlertTriangle,
  Users,
  FileText,
  Clock,
  Shield,
  RefreshCw,
  CheckCircle2,
  ExternalLink,
  Info,
  StopCircle,
} from 'lucide-react';

const jitsiScriptPromises = {};

function normalizeJitsiDomain(rawDomain) {
  const cleaned = String(rawDomain || 'meet.jit.si')
    .trim()
    .replace(/^https?:\/\//i, '')
    .split('/')[0]
    .split('?')[0]
    .split('#')[0]
    .trim()
    .toLowerCase();
  if (!cleaned || !/^[a-z0-9.-]+(:\d{1,5})?$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

function isValidRoomName(roomName) {
  const cleaned = String(roomName || '').trim();
  if (!cleaned) return false;
  // Support standard room slugs as well as optional tenant/room format
  return /^[a-zA-Z0-9_-]{3,128}(\/[a-zA-Z0-9_-]{3,128})?$/.test(cleaned);
}

function parseJitsiErrorDetails(err) {
  const name = String(
    err?.error?.name || err?.name || err?.type || err?.details?.error || ''
  ).trim();
  const rawMessage = String(
    err?.error?.message || err?.message || err?.details?.message || ''
  ).trim();
  const isRecoverable = Boolean(err?.error?.isRecoverable ?? err?.isRecoverable);
  const combined = `${name} ${rawMessage}`.toLowerCase();

  const isAuthOrLobbyWait =
    combined.includes('membersonly') ||
    combined.includes('authenticationrequired') ||
    combined.includes('moderator') ||
    combined.includes('lobby');

  const isDevicePermissionIssue =
    combined.includes('gum.') ||
    combined.includes('notallowederror') ||
    combined.includes('notfounderror') ||
    combined.includes('cameraerror') ||
    combined.includes('micerror') ||
    combined.includes('permission') ||
    combined.includes('devices');

  const friendlyMessage = rawMessage
    ? `${rawMessage}${name && !rawMessage.includes(name) ? ` (${name})` : ''}`
    : name
    ? `Jitsi conference reported an error (${name}).`
    : 'Jitsi conference connection error.';

  return {
    name,
    rawMessage,
    isRecoverable,
    isAuthOrLobbyWait,
    isDevicePermissionIssue,
    friendlyMessage,
  };
}

function loadJitsiExternalApi(domain, { forceReload = false } = {}) {
  const cleanDomain = normalizeJitsiDomain(domain);
  if (!cleanDomain) {
    const cfgErr = new Error(`Invalid Jitsi domain configured: "${domain || ''}".`);
    cfgErr.phase = 'config';
    return Promise.reject(cfgErr);
  }

  const loadedDomainAttr = typeof document !== 'undefined'
    ? document.querySelector(`script[data-jitsi-domain="${cleanDomain}"]`)
    : null;

  if (forceReload) {
    delete jitsiScriptPromises[cleanDomain];
    if (loadedDomainAttr && loadedDomainAttr.parentNode) {
      loadedDomainAttr.parentNode.removeChild(loadedDomainAttr);
    }
    if (typeof window !== 'undefined' && window.JitsiMeetExternalAPI) {
      // Clear reference only when explicitly forcing a script reload after failure
      try {
        delete window.JitsiMeetExternalAPI;
      } catch (e) {
        window.JitsiMeetExternalAPI = undefined;
      }
    }
  }

  if (typeof window !== 'undefined' && typeof window.JitsiMeetExternalAPI === 'function' && loadedDomainAttr?.dataset?.jitsiLoaded === 'true') {
    return Promise.resolve(window.JitsiMeetExternalAPI);
  }

  if (jitsiScriptPromises[cleanDomain]) {
    return jitsiScriptPromises[cleanDomain];
  }

  jitsiScriptPromises[cleanDomain] = new Promise((resolve, reject) => {
    const fail = (msg, phase = 'script') => {
      delete jitsiScriptPromises[cleanDomain];
      const err = new Error(msg);
      err.phase = phase;
      reject(err);
    };

    if (typeof document === 'undefined') {
      fail('Browser document environment is unavailable for Jitsi initialization.');
      return;
    }

    const existing = document.querySelector(`script[data-jitsi-domain="${cleanDomain}"]`);
    if (existing) {
      if (existing.dataset.jitsiLoaded === 'true') {
        if (typeof window.JitsiMeetExternalAPI === 'function') {
          resolve(window.JitsiMeetExternalAPI);
        } else {
          fail(`Jitsi script from ${cleanDomain} loaded, but window.JitsiMeetExternalAPI is unavailable.`);
        }
        return;
      }
      if (existing.dataset.jitsiLoaded === 'error') {
        if (existing.parentNode) existing.parentNode.removeChild(existing);
      } else {
        let settled = false;
        const timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          fail(`Timed out loading Jitsi External API script from ${cleanDomain}.`);
        }, 15000);
        existing.addEventListener('load', () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (typeof window.JitsiMeetExternalAPI === 'function') {
            resolve(window.JitsiMeetExternalAPI);
          } else {
            fail(`Jitsi Meet External API loaded from ${cleanDomain}, but window.JitsiMeetExternalAPI is missing.`);
          }
        }, { once: true });
        existing.addEventListener('error', () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          fail(`Failed to load Jitsi Meet External API script from ${cleanDomain}.`);
        }, { once: true });
        return;
      }
    }

    const script = document.createElement('script');
    script.src = `https://${cleanDomain}/external_api.js`;
    script.async = true;
    script.setAttribute('data-jitsi-domain', cleanDomain);
    script.dataset.jitsiLoaded = 'loading';

    let settled = false;
    const timeoutId = setTimeout(() => {
      if (settled) return;
      settled = true;
      script.dataset.jitsiLoaded = 'error';
      fail(`Timed out loading https://${cleanDomain}/external_api.js. Check firewall or network connectivity.`);
    }, 15000);

    script.onload = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      if (typeof window.JitsiMeetExternalAPI === 'function') {
        script.dataset.jitsiLoaded = 'true';
        resolve(window.JitsiMeetExternalAPI);
      } else {
        script.dataset.jitsiLoaded = 'error';
        fail(`https://${cleanDomain}/external_api.js loaded without exposing JitsiMeetExternalAPI.`);
      }
    };

    script.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      script.dataset.jitsiLoaded = 'error';
      fail(`Unable to load https://${cleanDomain}/external_api.js. Check network access, CSP rules, or JITSI_DOMAIN.`);
    };

    document.head.appendChild(script);
  });

  return jitsiScriptPromises[cleanDomain];
}

const JitsiMeetingRoom = ({
  meeting,
  jitsiConfig,
  canManage = false,
  onLeaveMeeting,
  onRequestEndMeeting,
  leaving = false,
  ending = false,
}) => {
  const containerRef = useRef(null);
  const apiRef = useRef(null);
  const initSequenceRef = useRef(0);

  const [initLoading, setInitLoading] = useState(true);
  const [initError, setInitError] = useState('');
  const [errorPhase, setErrorPhase] = useState(null); // 'config' | 'script' | 'connection' | null
  const [conferenceNotice, setConferenceNotice] = useState(null); // { type: 'lobby' | 'device', message: string }
  const [retryState, setRetryState] = useState({ count: 0, forceReload: false });
  const [showSidePanel, setShowSidePanel] = useState(true);
  const [joinedConference, setJoinedConference] = useState(false);

  const rawDomain = jitsiConfig?.jitsi_domain || 'meet.jit.si';
  const cleanDomain = normalizeJitsiDomain(rawDomain);
  const roomName = String(jitsiConfig?.room_name || meeting?.room_name || '').trim();
  const useJwt = Boolean(
    jitsiConfig?.jwt &&
    jitsiConfig?.jitsi_security_mode === 'jwt_authenticated'
  );
  const jwtToken = useJwt ? jitsiConfig.jwt : '';
  const displayName = jitsiConfig?.display_name || 'FreeMatch Participant';
  const participantEmail = jitsiConfig?.email || '';
  const isJwtMode = jitsiConfig?.jitsi_security_mode === 'jwt_authenticated';
  const directJoinUrl = cleanDomain && isValidRoomName(roomName)
    ? `https://${cleanDomain}/${roomName}`
    : null;

  useEffect(() => {
    let isMounted = true;
    const initSeq = ++initSequenceRef.current;
    let loadingTimer = null;

    const cleanupApi = () => {
      if (loadingTimer) {
        clearTimeout(loadingTimer);
        loadingTimer = null;
      }
      if (apiRef.current) {
        try {
          apiRef.current.executeCommand('hangup');
        } catch (e) {}
        try {
          apiRef.current.dispose();
        } catch (e) {}
        apiRef.current = null;
      }
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
    };

    setJoinedConference(false);
    setConferenceNotice(null);

    if (!cleanDomain) {
      cleanupApi();
      setInitError(`Invalid Jitsi domain "${rawDomain}". Please check backend JITSI_DOMAIN configuration.`);
      setErrorPhase('config');
      setInitLoading(false);
      return undefined;
    }

    if (!isValidRoomName(roomName)) {
      cleanupApi();
      setInitError('Meeting room identifier is missing or invalid.');
      setErrorPhase('config');
      setInitLoading(false);
      return undefined;
    }

    if (!containerRef.current) {
      return undefined;
    }

    cleanupApi();
    setInitLoading(true);
    setInitError('');
    setErrorPhase(null);

    loadJitsiExternalApi(cleanDomain, { forceReload: retryState.forceReload })
      .then((JitsiMeetExternalAPI) => {
        if (!isMounted || initSequenceRef.current !== initSeq || !containerRef.current) {
          return;
        }

        // Guarantee clean empty mount target right before instantiating
        cleanupApi();

        const options = {
          roomName,
          parentNode: containerRef.current,
          width: '100%',
          height: 540,
          userInfo: {
            displayName,
            ...(participantEmail ? { email: participantEmail } : {}),
          },
          configOverwrite: {
            // Enable interactive prejoin/login screen on public meet.jit.si so users can sign in or check audio cleanly
            prejoinPageEnabled: !isJwtMode,
            prejoinConfig: { enabled: !isJwtMode },
            disableDeepLinking: true,
            startWithAudioMuted: true,
            startWithVideoMuted: false,
          },
          interfaceConfigOverwrite: {
            SHOW_JITSI_WATERMARK: false,
            DISABLE_JOIN_LEAVE_NOTIFICATIONS: false,
            TOOLBAR_BUTTONS: [
              'microphone',
              'camera',
              'desktop',
              'chat',
              'participants-pane',
              'tileview',
              'raisehand',
              'fullscreen',
              'hangup',
            ],
          },
          ...(jwtToken ? { jwt: jwtToken } : {}),
        };

        let api = null;
        try {
          api = new JitsiMeetExternalAPI(cleanDomain, options);
        } catch (ctorErr) {
          setErrorPhase('connection');
          setInitError(ctorErr?.message || 'Failed to construct embedded Jitsi conference.');
          setInitLoading(false);
          return;
        }

        apiRef.current = api;

        api.addListener('videoConferenceJoined', () => {
          if (!isMounted || initSequenceRef.current !== initSeq) return;
          setInitLoading(false);
          setInitError('');
          setErrorPhase(null);
          setConferenceNotice(null);
          setJoinedConference(true);
        });

        api.addListener('videoConferenceLeft', () => {
          if (!isMounted || initSequenceRef.current !== initSeq) return;
          setJoinedConference(false);
          onLeaveMeeting?.();
        });

        api.addListener('readyToClose', () => {
          if (!isMounted || initSequenceRef.current !== initSeq) return;
          setJoinedConference(false);
          onLeaveMeeting?.();
        });

        api.addListener('cameraError', (err) => {
          if (!isMounted || initSequenceRef.current !== initSeq) return;
          setConferenceNotice({
            type: 'device',
            message: err?.message || 'Camera access unavailable or denied. You can still participate via audio or chat.',
          });
        });

        api.addListener('micError', (err) => {
          if (!isMounted || initSequenceRef.current !== initSeq) return;
          setConferenceNotice({
            type: 'device',
            message: err?.message || 'Microphone access unavailable or denied. Check browser permissions if you wish to speak.',
          });
        });

        api.addListener('errorOccurred', (err) => {
          if (!isMounted || initSequenceRef.current !== initSeq) return;
          const parsed = parseJitsiErrorDetails(err);

          if (parsed.isAuthOrLobbyWait) {
            setInitLoading(false);
            setJoinedConference(false);
            setConferenceNotice({
              type: 'lobby',
              message:
                `Waiting for moderator / Jitsi authentication on ${cleanDomain}. ` +
                'Sign in via the "Log-in" button inside the embedded Jitsi frame below to start this room, or use "Open in New Tab" if your browser blocks embedded sign-in.',
            });
            return;
          }

          if (parsed.isDevicePermissionIssue || parsed.isRecoverable) {
            setInitLoading(false);
            setConferenceNotice({
              type: 'device',
              message: parsed.friendlyMessage,
            });
            return;
          }

          setJoinedConference(false);
          setErrorPhase('connection');
          setInitError(parsed.friendlyMessage);
          setInitLoading(false);
        });

        // Clear loading overlay once iframe mounts cleanly even if interactive prejoin or permissions wait on the user
        loadingTimer = setTimeout(() => {
          if (isMounted && initSequenceRef.current === initSeq) {
            setInitLoading(false);
          }
        }, 3500);
      })
      .catch((err) => {
        if (!isMounted || initSequenceRef.current !== initSeq) return;
        setJoinedConference(false);
        setErrorPhase(err?.phase || 'script');
        setInitError(err?.message || 'Failed to load Jitsi Meet External API script.');
        setInitLoading(false);
      });

    return () => {
      isMounted = false;
      cleanupApi();
    };
  }, [cleanDomain, rawDomain, roomName, jwtToken, isJwtMode, displayName, participantEmail, retryState.count]);

  const handleRetryConnection = () => {
    setInitLoading(true);
    setInitError('');
    setConferenceNotice(null);
    setJoinedConference(false);
    const shouldForceReload = errorPhase === 'script' || typeof window?.JitsiMeetExternalAPI !== 'function';
    setErrorPhase(null);
    setRetryState((prev) => ({
      count: prev.count + 1,
      forceReload: shouldForceReload,
    }));
  };

  const handleManualLeave = () => {
    if (apiRef.current) {
      try {
        apiRef.current.executeCommand('hangup');
      } catch (e) {}
    }
    setJoinedConference(false);
    onLeaveMeeting?.();
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden flex flex-col">
      {/* Embedded Meeting Top Header */}
      <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-900 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
              <Video className="w-3.5 h-3.5" />
              <span>{meeting?.meeting_type || 'Meeting'}</span>
            </span>
            <span className="text-xs font-bold text-slate-300">
              {meeting?.project_title}
            </span>
            {joinedConference ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-500/25 text-blue-200 border border-blue-400/30">
                <CheckCircle2 className="w-3 h-3" />
                <span>Live Connected</span>
              </span>
            ) : initError ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/25 text-rose-200 border border-rose-400/30">
                <AlertTriangle className="w-3 h-3" />
                <span>Not Connected</span>
              </span>
            ) : conferenceNotice?.type === 'lobby' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/25 text-amber-200 border border-amber-400/30">
                <Clock className="w-3 h-3" />
                <span>Moderator Sign-In / Lobby</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-700 text-slate-200">
                <Info className="w-3 h-3" />
                <span>{initLoading ? 'Initializing Video...' : 'Awaiting Join'}</span>
              </span>
            )}
          </div>
          <h3 className="text-base sm:text-lg font-black">{meeting?.title}</h3>
          <p className="text-[11px] text-slate-300 font-medium flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              <span>
                {meeting?.meeting_date} •{' '}
                {meeting?.status === 'Completed' && meeting?.actual_end_time_hhmm
                  ? `Actual: ${meeting?.actual_start_time_hhmm || meeting?.start_time} – ${meeting?.actual_end_time_hhmm} (${meeting?.actual_duration_display || 'Completed'})`
                  : meeting?.end_time
                  ? `${meeting?.start_time} – ${meeting?.end_time} (${meeting?.timezone})`
                  : `Starts ${meeting?.start_time} (${meeting?.timezone})`}
              </span>
            </span>
            <span>Room: {roomName}</span>
            <span>Host: {cleanDomain || rawDomain}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {directJoinUrl && (
            <a
              href={directJoinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-extrabold text-slate-200 inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open in New Tab</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => setShowSidePanel((prev) => !prev)}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-extrabold text-slate-200 cursor-pointer"
          >
            {showSidePanel ? 'Hide Agenda & Roster' : 'Show Agenda & Roster'}
          </button>
          {canManage && meeting?.status !== 'Completed' && meeting?.status !== 'Cancelled' && (
            <button
              type="button"
              onClick={() => onRequestEndMeeting?.(meeting)}
              disabled={ending}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <StopCircle className="w-3.5 h-3.5" />
              <span>{ending ? 'Ending...' : 'End Meeting'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleManualLeave}
            disabled={leaving || ending}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <PhoneOff className="w-3.5 h-3.5" />
            <span>{leaving ? 'Leaving...' : 'Leave Meeting'}</span>
          </button>
        </div>
      </div>

      {/* Host Ended Meeting Banner for Active Participants */}
      {meeting?.status === 'Completed' && (
        <div className="px-4 py-2.5 text-xs font-extrabold bg-amber-100 border-b border-amber-300 text-amber-950 flex flex-wrap items-center justify-between gap-2">
          <span>
            This meeting was ended by the Scrum Master
            {meeting?.actual_end_time_hhmm ? ` at ${meeting.actual_end_time_hhmm}` : ''}
            {meeting?.actual_duration_display ? ` (Duration: ${meeting.actual_duration_display})` : ''}.
            {' '}Please click Leave Meeting to exit and record your departure.
          </span>
          <button
            type="button"
            onClick={handleManualLeave}
            disabled={leaving}
            className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold cursor-pointer"
          >
            {leaving ? 'Leaving...' : 'Leave Meeting Now'}
          </button>
        </div>
      )}

      {/* Security / Connection Notice Bars */}
      {jitsiConfig?.security_notice && (
        <div
          className={`px-4 py-2 text-[11px] font-semibold flex items-center gap-2 border-b ${
            jitsiConfig.jitsi_security_mode === 'jwt_authenticated'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <Shield className="w-3.5 h-3.5 shrink-0" />
          <span>{jitsiConfig.security_notice}</span>
        </div>
      )}

      {conferenceNotice && !initError && (
        <div
          className={`px-4 py-2.5 text-[11px] font-semibold flex items-center justify-between gap-3 border-b ${
            conferenceNotice.type === 'lobby'
              ? 'bg-blue-50 border-blue-200 text-blue-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{conferenceNotice.message}</span>
          </div>
          {directJoinUrl && conferenceNotice.type === 'lobby' && (
            <a
              href={directJoinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-extrabold shrink-0 inline-flex items-center gap-1"
            >
              <ExternalLink className="w-3 h-3" />
              <span>Open Jitsi Tab</span>
            </a>
          )}
        </div>
      )}

      {/* Main Embedded Conference + Info Side Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
        <div className={`${showSidePanel ? 'lg:col-span-8' : 'lg:col-span-12'} relative bg-slate-950 h-[540px]`}>
          {initLoading && !initError && (
            <div className="absolute inset-0 z-10 bg-slate-950/90 flex flex-col items-center justify-center text-white p-6 text-center space-y-2">
              <RefreshCw className="w-7 h-7 animate-spin text-blue-400" />
              <p className="text-sm font-extrabold">Initializing Embedded Jitsi Meet Conference...</p>
              <p className="text-xs text-slate-400">Connecting to {cleanDomain || rawDomain} ({roomName})</p>
            </div>
          )}

          {initError ? (
            <div className="absolute inset-0 z-10 bg-slate-950 flex flex-col items-center justify-center text-white p-6 text-center space-y-3">
              <AlertTriangle className="w-9 h-9 text-amber-400" />
              <p className="text-sm font-extrabold">
                {errorPhase === 'script'
                  ? 'Failed to Load Jitsi Meet Script'
                  : errorPhase === 'config'
                  ? 'Invalid Jitsi Meeting Configuration'
                  : 'Unable to Connect Embedded Jitsi Conference'}
              </p>
              <p className="text-xs text-slate-300 max-w-md">{initError}</p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleRetryConnection}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Connection</span>
                </button>
                {directJoinUrl && errorPhase !== 'config' && (
                  <a
                    href={directJoinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-extrabold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open in New Tab</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleManualLeave}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-extrabold cursor-pointer"
                >
                  Exit Room
                </button>
              </div>
            </div>
          ) : null}

          <div ref={containerRef} className="w-full h-[540px]" />
        </div>

        {showSidePanel && (
          <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-200 bg-slate-50/70 p-4 space-y-4 overflow-y-auto max-h-[540px] text-xs">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2">
              <p className="font-extrabold text-slate-700 uppercase text-[11px] flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-blue-600" />
                <span>Meeting Agenda</span>
              </p>
              <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">
                {meeting?.agenda || meeting?.description || 'No agenda provided.'}
              </p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-extrabold text-slate-700 uppercase text-[11px] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Invited Participants ({meeting?.invited_participants?.length || 0})</span>
                </p>
              </div>
              <p className="text-[10px] text-slate-500">
                Attendance marks room entry on FreeMatch AI; live video shows &ldquo;Live Connected&rdquo; once Jitsi media connects.
              </p>
              <div className="space-y-1.5">
                {(meeting?.invited_participants || []).map((p) => {
                  const attRec = (meeting?.attendance || []).find((a) => a.participant_id === p.id);
                  return (
                    <div key={p.id} className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200/70">
                      <div className="min-w-0">
                        <p className="font-extrabold text-slate-900 truncate">{p.name}</p>
                        <p className="text-[10px] text-slate-500 uppercase font-bold">{p.role}</p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                          attRec?.status === 'Joined' || attRec?.status === 'Present'
                            ? 'bg-emerald-100 text-emerald-700'
                            : attRec?.status === 'Left'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {attRec?.status || 'Invited'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default JitsiMeetingRoom;
