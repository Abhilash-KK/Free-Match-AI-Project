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
} from 'lucide-react';

const jitsiScriptPromises = {};

function loadJitsiExternalApi(domain) {
  if (typeof window !== 'undefined' && typeof window.JitsiMeetExternalAPI === 'function') {
    return Promise.resolve(window.JitsiMeetExternalAPI);
  }
  const cleanDomain = (domain || 'meet.jit.si').replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  if (jitsiScriptPromises[cleanDomain]) {
    return jitsiScriptPromises[cleanDomain];
  }

  jitsiScriptPromises[cleanDomain] = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-jitsi-domain="${cleanDomain}"]`);
    if (existing) {
      existing.addEventListener('load', () => {
        if (typeof window.JitsiMeetExternalAPI === 'function') {
          resolve(window.JitsiMeetExternalAPI);
        } else {
          reject(new Error('Jitsi Meet External API script loaded but JitsiMeetExternalAPI is unavailable.'));
        }
      });
      existing.addEventListener('error', () => reject(new Error(`Failed to load Jitsi Meet External API from ${cleanDomain}.`)));
      return;
    }

    const script = document.createElement('script');
    script.src = `https://${cleanDomain}/external_api.js`;
    script.async = true;
    script.setAttribute('data-jitsi-domain', cleanDomain);
    script.onload = () => {
      if (typeof window.JitsiMeetExternalAPI === 'function') {
        resolve(window.JitsiMeetExternalAPI);
      } else {
        delete jitsiScriptPromises[cleanDomain];
        reject(new Error('Jitsi Meet External API failed to initialize window.JitsiMeetExternalAPI.'));
      }
    };
    script.onerror = () => {
      delete jitsiScriptPromises[cleanDomain];
      reject(new Error(`Unable to connect to Jitsi server (${cleanDomain}). Check network access or JITSI_DOMAIN configuration.`));
    };
    document.head.appendChild(script);
  });

  return jitsiScriptPromises[cleanDomain];
}

const JitsiMeetingRoom = ({
  meeting,
  jitsiConfig,
  onLeaveMeeting,
  leaving = false,
}) => {
  const containerRef = useRef(null);
  const apiRef = useRef(null);
  const [initLoading, setInitLoading] = useState(true);
  const [initError, setInitError] = useState('');
  const [retryToken, setRetryToken] = useState(0);
  const [showSidePanel, setShowSidePanel] = useState(true);
  const [joinedConference, setJoinedConference] = useState(false);

  const domain = (jitsiConfig?.jitsi_domain || 'meet.jit.si').replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  const roomName = jitsiConfig?.room_name || meeting?.room_name;

  useEffect(() => {
    let isMounted = true;
    if (!roomName || !containerRef.current) return undefined;

    setInitLoading(true);
    setInitError('');
    setJoinedConference(false);

    if (apiRef.current) {
      try {
        apiRef.current.dispose();
      } catch (e) {}
      apiRef.current = null;
    }
    if (containerRef.current) {
      containerRef.current.innerHTML = '';
    }

    loadJitsiExternalApi(domain)
      .then((JitsiMeetExternalAPI) => {
        if (!isMounted || !containerRef.current) return;

        const options = {
          roomName,
          parentNode: containerRef.current,
          width: '100%',
          height: '100%',
          userInfo: {
            displayName: jitsiConfig?.display_name || 'FreeMatch Participant',
            ...(jitsiConfig?.email ? { email: jitsiConfig.email } : {}),
          },
          configOverwrite: {
            prejoinPageEnabled: false,
            disableDeepLinking: true,
            startWithAudioMuted: false,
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
          ...(jitsiConfig?.jwt ? { jwt: jitsiConfig.jwt } : {}),
        };

        const api = new JitsiMeetExternalAPI(domain, options);
        apiRef.current = api;

        api.addListener('videoConferenceJoined', () => {
          if (!isMounted) return;
          setInitLoading(false);
          setJoinedConference(true);
        });

        api.addListener('videoConferenceLeft', () => {
          if (!isMounted) return;
          onLeaveMeeting?.();
        });

        api.addListener('readyToClose', () => {
          if (!isMounted) return;
          onLeaveMeeting?.();
        });

        api.addListener('errorOccurred', (err) => {
          if (!isMounted) return;
          const msg = err?.error?.message || err?.message || 'Jitsi conference connection error.';
          setInitError(msg);
          setInitLoading(false);
        });

        // Clear loading overlay once iframe renders even if prejoin or browser prompt delays join event
        setTimeout(() => {
          if (isMounted) setInitLoading(false);
        }, 3500);
      })
      .catch((err) => {
        if (!isMounted) return;
        setInitError(err?.message || 'Failed to load Jitsi Meet video conference.');
        setInitLoading(false);
      });

    return () => {
      isMounted = false;
      if (apiRef.current) {
        try {
          apiRef.current.dispose();
        } catch (e) {}
        apiRef.current = null;
      }
    };
  }, [domain, roomName, jitsiConfig?.jwt, jitsiConfig?.display_name, jitsiConfig?.email, retryToken]);

  const handleManualLeave = () => {
    if (apiRef.current) {
      try {
        apiRef.current.executeCommand('hangup');
      } catch (e) {}
    }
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
            {joinedConference && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-500/20 text-blue-200">
                <CheckCircle2 className="w-3 h-3" />
                <span>Live Connected</span>
              </span>
            )}
          </div>
          <h3 className="text-base sm:text-lg font-black">{meeting?.title}</h3>
          <p className="text-[11px] text-slate-300 font-medium flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              <span>{meeting?.meeting_date} • {meeting?.start_time} – {meeting?.end_time} ({meeting?.timezone})</span>
            </span>
            <span>Room: {roomName}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowSidePanel((prev) => !prev)}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-extrabold text-slate-200 cursor-pointer"
          >
            {showSidePanel ? 'Hide Agenda & Roster' : 'Show Agenda & Roster'}
          </button>
          <button
            type="button"
            onClick={handleManualLeave}
            disabled={leaving}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <PhoneOff className="w-3.5 h-3.5" />
            <span>{leaving ? 'Leaving...' : 'Leave Meeting'}</span>
          </button>
        </div>
      </div>

      {/* Security Notice Bar */}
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

      {/* Main Embedded Conference + Info Side Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
        <div className={`${showSidePanel ? 'lg:col-span-8' : 'lg:col-span-12'} relative bg-slate-950 min-h-[500px]`}>
          {initLoading && !initError && (
            <div className="absolute inset-0 z-10 bg-slate-950/90 flex flex-col items-center justify-center text-white p-6 text-center space-y-2">
              <RefreshCw className="w-7 h-7 animate-spin text-blue-400" />
              <p className="text-sm font-extrabold">Initializing Embedded Jitsi Meet Conference...</p>
              <p className="text-xs text-slate-400">Connecting to {domain} ({roomName})</p>
            </div>
          )}

          {initError ? (
            <div className="absolute inset-0 z-10 bg-slate-950 flex flex-col items-center justify-center text-white p-6 text-center space-y-3">
              <AlertTriangle className="w-9 h-9 text-amber-400" />
              <p className="text-sm font-extrabold">Unable to Connect Embedded Jitsi Conference</p>
              <p className="text-xs text-slate-300 max-w-md">{initError}</p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRetryToken((prev) => prev + 1)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-extrabold cursor-pointer"
                >
                  Retry Connection
                </button>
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

          <div ref={containerRef} className="w-full h-full min-h-[520px]" />
        </div>

        {showSidePanel && (
          <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-200 bg-slate-50/70 p-4 space-y-4 overflow-y-auto max-h-[580px] text-xs">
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
              <p className="font-extrabold text-slate-700 uppercase text-[11px] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-indigo-600" />
                <span>Invited Participants ({meeting?.invited_participants?.length || 0})</span>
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
