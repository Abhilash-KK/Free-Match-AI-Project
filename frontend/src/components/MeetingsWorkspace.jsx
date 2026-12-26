/* eslint-disable */
import React, { useState, useEffect, useCallback } from 'react';
import JitsiMeetingRoom from './JitsiMeetingRoom';
import {
  Video,
  Calendar,
  Clock,
  Plus,
  Edit3,
  XCircle,
  RefreshCw,
  Users,
  FileText,
  CheckSquare,
  Search,
  X,
  Eye,
  StopCircle,
  AlertTriangle,
} from 'lucide-react';

const BACKEND_URL = (
  process.env.REACT_APP_BACKEND_URL ||
  process.env.REACT_APP_API_URL ||
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1'
    ? 'https://freematch-ai-backend.onrender.com'
    : 'http://localhost:8000')
).replace(/\/api\/?$/, '');

const MEETING_TYPES = [
  'Daily Scrum',
  'Sprint Planning',
  'Sprint Review',
  'Sprint Retrospective',
  'Project Discussion',
  'Other',
];

const MeetingsWorkspace = ({
  role = 'scrum_master', // 'scrum_master' | 'client' | 'freelancer'
  userSession,
  assignedProjects = [],
  workspaceProjectId = null,
  onSelectProjectId,
  onToast,
  onRefreshParent,
}) => {
  const isManager = role === 'scrum_master';
  const [meetings, setMeetings] = useState([]);
  const [overview, setOverview] = useState({ total: 0, scheduled: 0, ongoing: 0, completed: 0, cancelled: 0 });
  const [allowedParticipants, setAllowedParticipants] = useState([]);
  const [projectTasks, setProjectTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Embedded Jitsi conference state
  const [activeJitsiSession, setActiveJitsiSession] = useState(null); // { meeting, jitsi }
  const [joiningMeetingId, setJoiningMeetingId] = useState(null);
  const [leavingMeeting, setLeavingMeeting] = useState(false);
  const [confirmEndMeeting, setConfirmEndMeeting] = useState(null);
  const [endingMeeting, setEndingMeeting] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [serverOffsetMs, setServerOffsetMs] = useState(0);

  // Schedule / Edit meeting modal (SM only)
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState(null);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [scheduleFormError, setScheduleFormError] = useState('');
  const [scheduleForm, setScheduleForm] = useState({
    title: '',
    meeting_type: 'Daily Scrum',
    meeting_date: '',
    start_time: '10:00',
    timezone: 'Asia/Kolkata',
    description: '',
    agenda: '',
    status: 'Scheduled',
    invited_participant_ids: [],
  });

  // Meeting Details / Attendance / Minutes / Action Items modal
  const [detailMeeting, setDetailMeeting] = useState(null);
  const [detailTab, setDetailTab] = useState('overview'); // 'overview' | 'attendance' | 'minutes'
  const [savingMinutes, setSavingMinutes] = useState(false);
  const [minutesForm, setMinutesForm] = useState({
    summary: '',
    discussion_points: '',
    decisions_made: '',
  });
  const [actionItemForm, setActionItemForm] = useState({
    title: '',
    description: '',
    responsible_person_id: '',
    scrum_task_id: '',
    deadline: '',
    status: 'Open',
  });
  const [savingActionItem, setSavingActionItem] = useState(false);

  const activeProjectId = workspaceProjectId || (assignedProjects[0]?.id ?? null);

  const fetchMeetings = useCallback(async () => {
    if (!userSession?.token) {
      setError('Authentication token missing. Please sign in again.');
      setLoading(false);
      return;
    }
    if (isManager && !activeProjectId) {
      setMeetings([]);
      setOverview({ total: 0, scheduled: 0, ongoing: 0, completed: 0, cancelled: 0 });
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const url = isManager
        ? `${BACKEND_URL}/api/scrum-master/projects/${activeProjectId}/meetings/`
        : `${BACKEND_URL}/api/meetings/my/`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${userSession.token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || data.detail || 'Unable to load meetings.');
        setMeetings([]);
      } else {
        const list = Array.isArray(data.meetings) ? data.meetings : [];
        setMeetings(list);
        const refServerNow = list.find((m) => m?.server_now)?.server_now;
        if (refServerNow) {
          const parsedServer = Date.parse(refServerNow);
          if (!Number.isNaN(parsedServer)) {
            setServerOffsetMs(parsedServer - Date.now());
          }
        }
        if (data.overview) setOverview(data.overview);
        if (Array.isArray(data.allowed_participants)) setAllowedParticipants(data.allowed_participants);
        if (Array.isArray(data.project_tasks)) setProjectTasks(data.project_tasks);
        setDetailMeeting((prev) => {
          if (!prev) return null;
          return list.find((m) => m.id === prev.id) || prev;
        });
      }
    } catch (err) {
      setError('Network error while loading meetings.');
    } finally {
      setLoading(false);
    }
  }, [userSession?.token, isManager, activeProjectId]);

  useEffect(() => {
    fetchMeetings();
  }, [fetchMeetings]);

  // Live 1-second tick for countdown timers & join-window state transitions without page refresh
  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Poll active embedded meeting status so participants are notified cleanly when Scrum Master ends it
  const activeJitsiId = activeJitsiSession?.meeting?.id;
  const activeJitsiStatus = activeJitsiSession?.meeting?.status;
  useEffect(() => {
    if (!activeJitsiId || !userSession?.token || activeJitsiStatus === 'Completed' || activeJitsiStatus === 'Cancelled') {
      return undefined;
    }
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`${BACKEND_URL}/api/meetings/${activeJitsiId}/`, {
          headers: { Authorization: `Bearer ${userSession.token}` },
        });
        if (!res.ok) return;
        const data = await res.json().catch(() => ({}));
        if (data?.meeting && data.meeting.status !== activeJitsiStatus) {
          setActiveJitsiSession((prev) => (prev && prev.meeting?.id === activeJitsiId ? { ...prev, meeting: data.meeting } : prev));
          fetchMeetings();
          if (data.meeting.status === 'Completed') {
            onToast?.({
              message: `The Scrum Master has ended '${data.meeting.title}'. Click Leave Meeting to exit.`,
              type: 'info',
            });
          }
        }
      } catch (e) {}
    }, 10000);
    return () => clearInterval(timer);
  }, [activeJitsiId, activeJitsiStatus, userSession?.token, fetchMeetings, onToast]);

  const getIstNowParts = () => {
    const effective = new Date(Date.now() + serverOffsetMs);
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = Object.fromEntries(fmt.formatToParts(effective).map((p) => [p.type, p.value]));
    const hh = parts.hour === '24' ? '00' : parts.hour;
    return {
      dateStr: `${parts.year}-${parts.month}-${parts.day}`,
      timeStr: `${hh}:${parts.minute}`,
    };
  };

  const getLocalTodayStr = () => getIstNowParts().dateStr;

  const getLocalTimeStr = () => getIstNowParts().timeStr;

  const getScheduledStartMs = (m) => {
    if (!m) return NaN;
    if (m.scheduled_start_at) {
      const parsed = Date.parse(m.scheduled_start_at);
      if (!Number.isNaN(parsed)) return parsed;
    }
    if (m.meeting_date && m.start_time) {
      const parsed = Date.parse(`${m.meeting_date}T${m.start_time.slice(0, 5)}:00+05:30`);
      if (!Number.isNaN(parsed)) return parsed;
    }
    return NaN;
  };

  const formatCountdownText = (diffMs) => {
    if (diffMs <= 0) return 'Meeting is ready to join';
    if (diffMs < 60000) {
      const secs = Math.max(1, Math.ceil(diffMs / 1000));
      return `Starts in ${secs} second${secs === 1 ? '' : 's'}`;
    }
    const totalMins = Math.ceil(diffMs / 60000);
    const hrs = Math.floor(totalMins / 60);
    const remMins = totalMins % 60;
    if (hrs > 0 && remMins > 0) {
      return `Starts in ${hrs} hour${hrs === 1 ? '' : 's'} ${remMins} minute${remMins === 1 ? '' : 's'}`;
    }
    if (hrs > 0) {
      return `Starts in ${hrs} hour${hrs === 1 ? '' : 's'}`;
    }
    return `Starts in ${remMins} minute${remMins === 1 ? '' : 's'}`;
  };

  const formatIstClock = (epochMs) => {
    if (Number.isNaN(epochMs)) return '';
    try {
      return new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }).format(new Date(epochMs));
    } catch (e) {
      return '';
    }
  };

  const getMeetingTimingState = (m) => {
    if (!m) {
      return { canJoin: false, stateType: 'upcoming', primaryLabel: '', secondaryLabel: '', badgeCls: '' };
    }
    if (m.status === 'Cancelled') {
      return {
        canJoin: false,
        stateType: 'cancelled',
        primaryLabel: 'Meeting cancelled',
        secondaryLabel: 'Joining unavailable.',
        badgeCls: 'bg-rose-50 text-rose-700 border border-rose-200',
      };
    }
    if (m.status === 'Completed') {
      return {
        canJoin: false,
        stateType: 'completed',
        primaryLabel: 'Meeting completed',
        secondaryLabel: m.actual_duration_display ? `Actual duration: ${m.actual_duration_display}` : 'Ended',
        badgeCls: 'bg-slate-100 text-slate-700 border border-slate-200',
      };
    }
    if (m.status === 'Ongoing') {
      return {
        canJoin: true,
        stateType: 'ongoing',
        primaryLabel: 'Meeting is ongoing',
        secondaryLabel: 'Meeting is currently in progress',
        badgeCls: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
      };
    }

    const startMs = getScheduledStartMs(m);
    const effectiveNowMs = nowMs + serverOffsetMs;
    const diffMs = startMs - effectiveNowMs;
    const earlyWindowMs = 15 * 60 * 1000;

    if (Number.isNaN(diffMs)) {
      return {
        canJoin: Boolean(m.can_join),
        stateType: m.can_join ? 'ready' : 'upcoming',
        primaryLabel: m.can_join ? 'Meeting is ready to join' : 'Scheduled',
        secondaryLabel: m.join_unavailable_reason || '',
        badgeCls: m.can_join
          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          : 'bg-amber-50 text-amber-800 border border-amber-200',
      };
    }

    if (diffMs <= 0) {
      return {
        canJoin: true,
        stateType: 'ready',
        primaryLabel: 'Meeting is ready to join',
        secondaryLabel: 'Scheduled start time has arrived',
        badgeCls: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
      };
    }

    const countdownText = formatCountdownText(diffMs);
    if (diffMs <= earlyWindowMs) {
      return {
        canJoin: true,
        stateType: 'ready_early',
        primaryLabel: countdownText,
        secondaryLabel: 'Meeting is ready to join (15-min early window open)',
        badgeCls: 'bg-blue-50 text-blue-700 border border-blue-200',
      };
    }

    const opensAtLabel = formatIstClock(startMs - earlyWindowMs);
    return {
      canJoin: false,
      stateType: 'upcoming',
      primaryLabel: countdownText,
      secondaryLabel: opensAtLabel
        ? `Joining opens at ${opensAtLabel} IST (15 min before start)`
        : 'Joining opens 15 minutes before scheduled start',
      badgeCls: 'bg-amber-50 text-amber-800 border border-amber-200',
    };
  };

  const formatMeetingTimeDisplay = (m) => {
    if (!m) return '';
    if (m.status === 'Completed' && m.actual_end_time_hhmm) {
      return `Actual: ${m.actual_start_time_hhmm || m.start_time} – ${m.actual_end_time_hhmm} (${m.timezone})`;
    }
    if (m.end_time) {
      return `${m.start_time} – ${m.end_time} (${m.timezone})`;
    }
    return `Starts ${m.start_time} (${m.timezone})`;
  };

  const openScheduleModal = (existing = null) => {
    if (!isManager) return;
    if (existing) {
      setEditingMeeting(existing);
      setScheduleForm({
        title: existing.title || '',
        meeting_type: existing.meeting_type || 'Daily Scrum',
        meeting_date: existing.meeting_date || '',
        start_time: existing.start_time || '10:00',
        timezone: existing.timezone || 'Asia/Kolkata',
        description: existing.description || '',
        agenda: existing.agenda || '',
        status: existing.status || 'Scheduled',
        invited_participant_ids: (existing.invited_participants || []).map((p) => p.id),
      });
    } else {
      setEditingMeeting(null);
      const now = new Date();
      let defaultDate = getLocalTodayStr();
      let defaultStart = getLocalTimeStr(now);
      if (now.getHours() === 23 && now.getMinutes() >= 45) {
        const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        const y = tomorrow.getFullYear();
        const m = String(tomorrow.getMonth() + 1).padStart(2, '0');
        const day = String(tomorrow.getDate()).padStart(2, '0');
        defaultDate = `${y}-${m}-${day}`;
        defaultStart = '10:00';
      }
      setScheduleForm({
        title: '',
        meeting_type: 'Daily Scrum',
        meeting_date: defaultDate,
        start_time: defaultStart,
        timezone: 'Asia/Kolkata',
        description: '',
        agenda: '',
        status: 'Scheduled',
        invited_participant_ids: allowedParticipants.map((p) => p.id),
      });
    }
    setScheduleFormError('');
    setShowScheduleModal(true);
  };

  const toggleParticipantInvite = (uid) => {
    setScheduleForm((prev) => {
      const exists = prev.invited_participant_ids.includes(uid);
      return {
        ...prev,
        invited_participant_ids: exists
          ? prev.invited_participant_ids.filter((id) => id !== uid)
          : [...prev.invited_participant_ids, uid],
      };
    });
  };

  const handleSaveMeeting = async (e) => {
    e.preventDefault();
    if (!isManager || !activeProjectId || !userSession?.token) return;
    setScheduleFormError('');
    const failSchedule = (msg) => {
      setScheduleFormError(msg);
      onToast?.({ message: msg, type: 'error' });
    };
    if (!(scheduleForm.title || '').trim()) {
      failSchedule('Meeting title is required.');
      return;
    }
    if (!scheduleForm.meeting_date || !scheduleForm.start_time) {
      failSchedule('Meeting date and start time are required.');
      return;
    }
    const { dateStr: todayStr, timeStr: nowTimeStr } = getIstNowParts();
    if (!editingMeeting || scheduleForm.status === 'Scheduled') {
      if (scheduleForm.meeting_date < todayStr) {
        failSchedule('Cannot schedule a meeting on a past date. Select today or a future date.');
        return;
      }
      if (scheduleForm.meeting_date === todayStr && scheduleForm.start_time < nowTimeStr) {
        failSchedule('Cannot set start time in the past. Select the current time or later.');
        return;
      }
    }
    setSavingSchedule(true);
    try {
      const url = editingMeeting
        ? `${BACKEND_URL}/api/scrum-master/projects/${activeProjectId}/meetings/${editingMeeting.id}/`
        : `${BACKEND_URL}/api/scrum-master/projects/${activeProjectId}/meetings/`;
      const method = editingMeeting ? 'PATCH' : 'POST';
      const payload = {
        title: scheduleForm.title,
        meeting_type: scheduleForm.meeting_type,
        meeting_date: scheduleForm.meeting_date,
        start_time: scheduleForm.start_time,
        timezone: scheduleForm.timezone || 'Asia/Kolkata',
        description: scheduleForm.description,
        agenda: scheduleForm.agenda,
        invited_participant_ids: scheduleForm.invited_participant_ids,
      };
      if (!editingMeeting) {
        payload.status = 'Scheduled';
      }
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userSession.token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        failSchedule(data.error || data.detail || 'Failed to save meeting.');
      } else {
        onToast?.({ message: data.message || 'Meeting saved successfully.', type: 'success' });
        setScheduleFormError('');
        setShowScheduleModal(false);
        setEditingMeeting(null);
        fetchMeetings();
        onRefreshParent?.();
      }
    } catch (err) {
      failSchedule('Network error while saving meeting.');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleCancelMeeting = async (meeting) => {
    if (!isManager || !activeProjectId || !userSession?.token || !meeting) return;
    try {
      const res = await fetch(
        `${BACKEND_URL}/api/scrum-master/projects/${activeProjectId}/meetings/${meeting.id}/cancel/`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${userSession.token}` },
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onToast?.({ message: data.error || 'Failed to cancel meeting.', type: 'error' });
      } else {
        onToast?.({ message: data.message || 'Meeting cancelled.', type: 'info' });
        fetchMeetings();
        onRefreshParent?.();
      }
    } catch (err) {
      onToast?.({ message: 'Network error cancelling meeting.', type: 'error' });
    }
  };

  const handleConfirmEndMeeting = async () => {
    const targetMeeting = confirmEndMeeting;
    if (!isManager || !activeProjectId || !userSession?.token || !targetMeeting) return;
    setEndingMeeting(true);
    try {
      const res = await fetch(
        `${BACKEND_URL}/api/scrum-master/projects/${activeProjectId}/meetings/${targetMeeting.id}/end/`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${userSession.token}` },
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onToast?.({ message: data.error || data.detail || 'Failed to end meeting.', type: 'error' });
      } else {
        onToast?.({ message: data.message || 'Meeting ended and duration recorded.', type: 'success' });
        if (activeJitsiSession?.meeting?.id === targetMeeting.id) {
          setActiveJitsiSession(null);
        }
        if (detailMeeting?.id === targetMeeting.id && data.meeting) {
          setDetailMeeting(data.meeting);
        }
        setConfirmEndMeeting(null);
        fetchMeetings();
        onRefreshParent?.();
      }
    } catch (err) {
      onToast?.({ message: 'Network error while ending meeting.', type: 'error' });
    } finally {
      setEndingMeeting(false);
    }
  };

  const handleJoinMeeting = async (meeting) => {
    if (!meeting || !userSession?.token) return;
    setJoiningMeetingId(meeting.id);
    try {
      const res = await fetch(`${BACKEND_URL}/api/meetings/${meeting.id}/join/`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${userSession.token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onToast?.({ message: data.error || data.detail || 'Unable to join meeting.', type: 'error' });
      } else {
        setActiveJitsiSession({
          meeting: data.meeting || meeting,
          jitsi: data.jitsi,
        });
        fetchMeetings();
      }
    } catch (err) {
      onToast?.({ message: 'Network error joining meeting.', type: 'error' });
    } finally {
      setJoiningMeetingId(null);
    }
  };

  const handleLeaveEmbeddedMeeting = async () => {
    const mtId = activeJitsiSession?.meeting?.id;
    if (mtId && userSession?.token) {
      setLeavingMeeting(true);
      try {
        await fetch(`${BACKEND_URL}/api/meetings/${mtId}/leave/`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${userSession.token}` },
        });
      } catch (e) {}
      setLeavingMeeting(false);
    }
    setActiveJitsiSession(null);
    fetchMeetings();
    onRefreshParent?.();
  };

  const openDetailModal = async (meeting, tab = 'overview') => {
    setDetailMeeting(meeting);
    setDetailTab(tab);
    setMinutesForm({
      summary: meeting?.minutes?.summary || '',
      discussion_points: meeting?.minutes?.discussion_points || '',
      decisions_made: meeting?.minutes?.decisions_made || '',
    });
    setActionItemForm({
      title: '',
      description: '',
      responsible_person_id: '',
      scrum_task_id: '',
      deadline: '',
      status: 'Open',
    });
    if (!userSession?.token) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/meetings/${meeting.id}/`, {
        headers: { Authorization: `Bearer ${userSession.token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.meeting) {
        setDetailMeeting(data.meeting);
        setMinutesForm({
          summary: data.meeting.minutes?.summary || '',
          discussion_points: data.meeting.minutes?.discussion_points || '',
          decisions_made: data.meeting.minutes?.decisions_made || '',
        });
      }
    } catch (e) {}
  };

  const handleUpdateAttendanceStatus = async (meetingId, participantId, statusVal) => {
    if (!isManager || !userSession?.token) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/meetings/${meetingId}/attendance/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userSession.token}`,
        },
        body: JSON.stringify({ participant_id: participantId, status: statusVal }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onToast?.({ message: data.error || 'Failed to update attendance.', type: 'error' });
      } else {
        onToast?.({ message: 'Attendance updated.', type: 'success' });
        fetchMeetings();
      }
    } catch (err) {
      onToast?.({ message: 'Network error updating attendance.', type: 'error' });
    }
  };

  const handleSaveMinutes = async (e) => {
    e.preventDefault();
    if (!isManager || !detailMeeting || !userSession?.token) return;
    setSavingMinutes(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/meetings/${detailMeeting.id}/minutes/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userSession.token}`,
        },
        body: JSON.stringify(minutesForm),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onToast?.({ message: data.error || 'Failed to save meeting minutes.', type: 'error' });
      } else {
        onToast?.({ message: data.message || 'Meeting minutes saved.', type: 'success' });
        if (data.meeting) setDetailMeeting(data.meeting);
        fetchMeetings();
      }
    } catch (err) {
      onToast?.({ message: 'Network error saving meeting minutes.', type: 'error' });
    } finally {
      setSavingMinutes(false);
    }
  };

  const handleAddActionItem = async (e) => {
    e.preventDefault();
    if (!isManager || !detailMeeting || !userSession?.token) return;
    setSavingActionItem(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/meetings/${detailMeeting.id}/action-items/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userSession.token}`,
        },
        body: JSON.stringify({
          ...actionItemForm,
          responsible_person_id: actionItemForm.responsible_person_id || null,
          scrum_task_id: actionItemForm.scrum_task_id || null,
          deadline: actionItemForm.deadline || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onToast?.({ message: data.error || 'Failed to add action item.', type: 'error' });
      } else {
        onToast?.({ message: 'Action item added.', type: 'success' });
        setActionItemForm({
          title: '',
          description: '',
          responsible_person_id: '',
          scrum_task_id: '',
          deadline: '',
          status: 'Open',
        });
        openDetailModal(detailMeeting, 'minutes');
        fetchMeetings();
      }
    } catch (err) {
      onToast?.({ message: 'Network error adding action item.', type: 'error' });
    } finally {
      setSavingActionItem(false);
    }
  };

  const handleUpdateActionItemStatus = async (itemId, newStatus) => {
    if (!detailMeeting || !userSession?.token) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/meetings/${detailMeeting.id}/action-items/${itemId}/`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userSession.token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onToast?.({ message: data.error || 'Unable to update action item status.', type: 'error' });
      } else {
        openDetailModal(detailMeeting, 'minutes');
        fetchMeetings();
      }
    } catch (err) {
      onToast?.({ message: 'Network error updating action item.', type: 'error' });
    }
  };

  const filteredMeetings = meetings.filter((m) => {
    if (statusFilter !== 'all' && (m.status || '').toLowerCase() !== statusFilter.toLowerCase()) {
      return false;
    }
    if (dateFilter && m.meeting_date !== dateFilter) {
      return false;
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (m.title || '').toLowerCase().includes(q) ||
      (m.agenda || '').toLowerCase().includes(q) ||
      (m.project_title || '').toLowerCase().includes(q) ||
      (m.meeting_type || '').toLowerCase().includes(q)
    );
  });

  // Group filtered meetings by meeting_date for date-based calendar view
  const groupedByDate = filteredMeetings.reduce((acc, m) => {
    const key = m.meeting_date || 'Unscheduled';
    if (!acc[key]) acc[key] = [];
    acc[key].push(m);
    return acc;
  }, {});
  const sortedDates = Object.keys(groupedByDate).sort((a, b) => (a < b ? 1 : -1));

  return (
    <div className="p-4 sm:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="editorial-page-title text-slate-900 flex items-center gap-2.5">
            <Video className="w-6 h-6 text-blue-600" />
            <span>Project Meetings &amp; Video Conferencing</span>
          </h2>
          <p className="text-xs text-slate-500 font-medium mt-1">
            {isManager
              ? 'Schedule Scrum meetings, launch embedded Jitsi video rooms, record attendance, and maintain manual meeting minutes.'
              : 'View upcoming project meetings, join embedded video calls securely, and inspect meeting minutes and action items.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isManager && assignedProjects.length > 0 && (
            <select
              value={activeProjectId || ''}
              onChange={(e) => onSelectProjectId?.(Number(e.target.value))}
              className="px-3.5 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white text-slate-800"
            >
              {assignedProjects.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={fetchMeetings}
            className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
            title="Refresh Meetings"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {isManager && activeProjectId && (
            <button
              type="button"
              onClick={() => openScheduleModal(null)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Schedule Meeting</span>
            </button>
          )}
        </div>
      </div>

      {/* Embedded Active Jitsi Room */}
      {activeJitsiSession && (
        <JitsiMeetingRoom
          key={activeJitsiSession.meeting?.id || 'active-jitsi'}
          meeting={activeJitsiSession.meeting}
          jitsiConfig={activeJitsiSession.jitsi}
          canManage={isManager}
          onLeaveMeeting={handleLeaveEmbeddedMeeting}
          onRequestEndMeeting={(m) => setConfirmEndMeeting(m)}
          leaving={leavingMeeting}
          ending={endingMeeting}
        />
      )}

      {isManager && assignedProjects.length === 0 ? (
        <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center space-y-2">
          <Video className="w-10 h-10 text-slate-400 mx-auto" />
          <p className="text-sm font-extrabold text-slate-800">No assigned projects</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Meeting scheduling unlocks once an Administrator assigns an approved project to your account.
          </p>
        </div>
      ) : (
        <>
          {/* Overview Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { id: 'all', label: 'Total Meetings', val: overview.total, cls: 'text-slate-900' },
              { id: 'Scheduled', label: 'Upcoming', val: overview.scheduled, cls: 'text-blue-600' },
              { id: 'Ongoing', label: 'Ongoing', val: overview.ongoing, cls: 'text-emerald-600' },
              { id: 'Completed', label: 'Completed', val: overview.completed, cls: 'text-indigo-600' },
              { id: 'Cancelled', label: 'Cancelled', val: overview.cancelled, cls: 'text-rose-600' },
            ].map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => setStatusFilter(card.id)}
                className={`bg-white p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                  statusFilter === card.id ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <p className="text-[11px] font-extrabold uppercase text-slate-500">{card.label}</p>
                <p className={`text-2xl font-black mt-1 ${card.cls}`}>{card.val}</p>
              </button>
            ))}
          </div>

          {/* Search & Date Filters */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search meeting title, type, agenda, or project..."
                className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-blue-500"
              />
            </div>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="px-3 py-2 rounded-xl bg-slate-100 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Clear Date
              </button>
            )}
          </div>

          {/* Date-Grouped Meeting List */}
          <div className="space-y-4">
            {loading && meetings.length === 0 ? (
              <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center text-xs font-semibold text-slate-500">
                Loading project meetings...
              </div>
            ) : error ? (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 flex items-center justify-between">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={fetchMeetings}
                  className="px-3 py-1.5 bg-rose-600 text-white rounded-xl text-xs font-extrabold cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : sortedDates.length === 0 ? (
              <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center space-y-2">
                <Calendar className="w-9 h-9 text-slate-400 mx-auto" />
                <p className="text-sm font-extrabold text-slate-800">No meetings match your filter</p>
                <p className="text-xs text-slate-500">
                  {isManager
                    ? 'Click "Schedule Meeting" to invite project team members.'
                    : 'Scheduled project meetings will appear here automatically.'}
                </p>
              </div>
            ) : (
              sortedDates.map((dateKey) => (
                <div key={dateKey} className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-xs space-y-3">
                  <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                    <Calendar className="w-4 h-4 text-blue-600" />
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">{dateKey}</h3>
                  </div>

                  <div className="space-y-3">
                    {groupedByDate[dateKey].map((m) => {
                      const timing = getMeetingTimingState(m);
                      return (
                      <div
                        key={m.id}
                        className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-indigo-50 text-indigo-700">
                              {m.meeting_type}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                                m.status === 'Ongoing'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : m.status === 'Scheduled'
                                  ? 'bg-blue-50 text-blue-700'
                                  : m.status === 'Completed'
                                  ? 'bg-slate-200 text-slate-700'
                                  : 'bg-rose-100 text-rose-700'
                              }`}
                            >
                              {m.status}
                            </span>
                            <span className="text-[11px] font-bold text-slate-500">{m.project_title}</span>
                          </div>
                          <h4 className="text-sm font-extrabold text-slate-900">{m.title}</h4>
                          {m.agenda && <p className="text-xs text-slate-600 line-clamp-2">{m.agenda}</p>}
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-extrabold ${timing.badgeCls}`}>
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                              <span>{timing.primaryLabel}</span>
                            </span>
                            {timing.secondaryLabel && (
                              <span className="text-[11px] font-semibold text-slate-600">
                                {timing.secondaryLabel}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-500 pt-0.5">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              <span>{formatMeetingTimeDisplay(m)}</span>
                            </span>
                            {m.status === 'Completed' && m.actual_duration_display && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-extrabold">
                                Actual duration: {m.actual_duration_display}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1">
                              <Users className="w-3.5 h-3.5" />
                              <span>{m.participants_count} invited • {m.attendance_count} joined</span>
                            </span>
                            {m.has_minutes && (
                              <span className="text-emerald-700 font-bold">Minutes Recorded</span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleJoinMeeting(m)}
                            disabled={!timing.canJoin || joiningMeetingId === m.id}
                            title={timing.canJoin ? 'Join embedded Jitsi conference' : timing.secondaryLabel || 'Joining unavailable'}
                            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 ${
                              timing.canJoin
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-60'
                                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            <Video className="w-3.5 h-3.5" />
                            <span>
                              {joiningMeetingId === m.id
                                ? 'Joining...'
                                : timing.canJoin
                                ? 'Join Meeting'
                                : m.status === 'Completed' || m.status === 'Cancelled'
                                ? 'Joining Unavailable'
                                : 'Join Meeting'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openDetailModal(m, 'overview')}
                            className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Details &amp; Minutes</span>
                          </button>
                          {isManager && m.status !== 'Cancelled' && m.status !== 'Completed' && (
                            <>
                              <button
                                type="button"
                                onClick={() => setConfirmEndMeeting(m)}
                                disabled={endingMeeting}
                                className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                title="End Meeting & Record Duration"
                              >
                                <StopCircle className="w-3.5 h-3.5" />
                                <span>End Meeting</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openScheduleModal(m)}
                                className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-blue-50 text-blue-600 cursor-pointer"
                                title="Edit Meeting"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCancelMeeting(m)}
                                className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-rose-50 text-rose-600 cursor-pointer"
                                title="Cancel Meeting"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* MODAL: SCHEDULE / EDIT MEETING (SCRUM MASTER ONLY) */}
      {showScheduleModal && isManager && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="p-6 sm:p-7 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto bg-white border border-slate-200 text-slate-900 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="editorial-modal-title">{editingMeeting ? 'Edit Project Meeting' : 'Schedule Project Meeting'}</h3>
              <button
                type="button"
                onClick={() => { setShowScheduleModal(false); setScheduleFormError(''); }}
                className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveMeeting} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Meeting Title *</label>
                  <input
                    type="text"
                    required
                    value={scheduleForm.title}
                    onChange={(e) => setScheduleForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. Daily Standup – Sprint 1"
                    className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Meeting Type</label>
                  <select
                    value={scheduleForm.meeting_type}
                    onChange={(e) => setScheduleForm((p) => ({ ...p, meeting_type: e.target.value }))}
                    className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold bg-white"
                  >
                    {MEETING_TYPES.map((mt) => (
                      <option key={mt} value={mt}>{mt}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Date (Asia/Kolkata) *</label>
                  <input
                    type="date"
                    required
                    min={(!editingMeeting || scheduleForm.status === 'Scheduled') ? getLocalTodayStr() : undefined}
                    value={scheduleForm.meeting_date}
                    onChange={(e) => setScheduleForm((p) => ({ ...p, meeting_date: e.target.value }))}
                    className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Start Time (Asia/Kolkata) *</label>
                  <input
                    type="time"
                    required
                    min={
                      (!editingMeeting || scheduleForm.status === 'Scheduled') &&
                      scheduleForm.meeting_date === getLocalTodayStr()
                        ? getLocalTimeStr()
                        : undefined
                    }
                    value={scheduleForm.start_time}
                    onChange={(e) => setScheduleForm((p) => ({ ...p, start_time: e.target.value }))}
                    className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold"
                  />
                </div>
              </div>
              <p className="text-[11px] font-semibold text-slate-500">
                {editingMeeting
                  ? `Current status: ${scheduleForm.status}. Joining opens automatically 15 minutes before the scheduled start time.`
                  : 'New meetings start in Scheduled status automatically. Joining opens 15 minutes before start time.'}
              </p>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Agenda</label>
                <textarea
                  rows={2}
                  value={scheduleForm.agenda}
                  onChange={(e) => setScheduleForm((p) => ({ ...p, agenda: e.target.value }))}
                  placeholder="Key topics, sprint blockers, review items..."
                  className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={scheduleForm.description}
                  onChange={(e) => setScheduleForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Optional meeting notes..."
                  className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Invited Project Participants</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  {allowedParticipants.map((p) => (
                    <label key={p.id} className="inline-flex items-center gap-2 cursor-pointer font-semibold">
                      <input
                        type="checkbox"
                        checked={scheduleForm.invited_participant_ids.includes(p.id)}
                        onChange={() => toggleParticipantInvite(p.id)}
                        className="rounded border-slate-300"
                      />
                      <span>{p.name} <span className="text-slate-400">({p.role})</span></span>
                    </label>
                  ))}
                </div>
              </div>

              {scheduleFormError && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-extrabold flex items-center justify-between gap-2"
                >
                  <span>{scheduleFormError}</span>
                  <button
                    type="button"
                    onClick={() => setScheduleFormError('')}
                    className="text-rose-500 hover:text-rose-800 p-0.5 cursor-pointer"
                    aria-label="Dismiss error"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowScheduleModal(false); setScheduleFormError(''); }}
                  className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSchedule}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {savingSchedule ? 'Saving...' : editingMeeting ? 'Update Meeting' : 'Schedule Meeting'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: MEETING DETAILS, ATTENDANCE, MINUTES & ACTION ITEMS */}
      {detailMeeting && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="p-6 sm:p-7 rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto bg-white border border-slate-200 text-slate-900 shadow-2xl space-y-5 text-xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-indigo-50 text-indigo-700">
                    {detailMeeting.meeting_type}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-blue-50 text-blue-700">
                    {detailMeeting.status}
                  </span>
                </div>
                <h3 className="editorial-modal-title">{detailMeeting.title}</h3>
                <p className="text-slate-500 font-semibold mt-0.5">
                  {detailMeeting.project_title} • {detailMeeting.meeting_date} ({formatMeetingTimeDisplay(detailMeeting)})
                </p>
                {(() => {
                  const detailTiming = getMeetingTimingState(detailMeeting);
                  return (
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-extrabold ${detailTiming.badgeCls}`}>
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>{detailTiming.primaryLabel}</span>
                      </span>
                      {detailTiming.secondaryLabel && (
                        <span className="text-[11px] font-semibold text-slate-600">{detailTiming.secondaryLabel}</span>
                      )}
                    </div>
                  );
                })()}
                {detailMeeting.status === 'Completed' && (
                  <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] font-bold text-slate-600">
                    <span>
                      Actual Start: <strong className="text-slate-900">{detailMeeting.actual_start_time_display || detailMeeting.start_time}</strong>
                    </span>
                    <span>
                      Actual End: <strong className="text-slate-900">{detailMeeting.actual_end_time_display || detailMeeting.end_time || '—'}</strong>
                    </span>
                    {detailMeeting.actual_duration_display && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-extrabold">
                        Duration: {detailMeeting.actual_duration_display}
                      </span>
                    )}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDetailMeeting(null)}
                className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
              {[
                { id: 'overview', label: 'Agenda & Info' },
                { id: 'attendance', label: `Attendance (${detailMeeting.attendance?.length || 0})` },
                { id: 'minutes', label: `Minutes & Action Items (${detailMeeting.action_items?.length || 0})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDetailTab(t.id)}
                  className={`px-3.5 py-1.5 rounded-xl font-extrabold cursor-pointer ${
                    detailTab === t.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {detailTab === 'overview' && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                  <p className="font-extrabold uppercase text-[11px] text-slate-500">Agenda</p>
                  <p className="text-slate-700 whitespace-pre-wrap">{detailMeeting.agenda || 'No agenda recorded.'}</p>
                </div>
                {detailMeeting.description && (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                    <p className="font-extrabold uppercase text-[11px] text-slate-500">Description</p>
                    <p className="text-slate-700 whitespace-pre-wrap">{detailMeeting.description}</p>
                  </div>
                )}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                  <p className="font-extrabold uppercase text-[11px] text-slate-500">Jitsi Room ID</p>
                  <p className="font-mono font-bold text-slate-800">{detailMeeting.room_name}</p>
                </div>
              </div>
            )}

            {detailTab === 'attendance' && (
              <div className="space-y-2.5">
                {(detailMeeting.attendance || []).length === 0 ? (
                  <p className="text-slate-500 py-6 text-center">No attendance records yet.</p>
                ) : (
                  detailMeeting.attendance.map((att) => (
                    <div
                      key={att.id}
                      className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-extrabold text-slate-900">{att.name} <span className="text-blue-600 uppercase text-[10px]">({att.role})</span></p>
                        <p className="text-[11px] text-slate-500">
                          {att.joined_at_display ? `Joined: ${att.joined_at_display}` : 'Not joined yet'}
                          {att.left_at_display ? ` • Left: ${att.left_at_display}` : ''}
                        </p>
                      </div>
                      {isManager ? (
                        <select
                          value={att.status}
                          onChange={(e) => handleUpdateAttendanceStatus(detailMeeting.id, att.participant_id, e.target.value)}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-bold"
                        >
                          {['Invited', 'Joined', 'Present', 'Left', 'Absent'].map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-blue-50 text-blue-700 self-start sm:self-auto">
                          {att.status}
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {detailTab === 'minutes' && (
              <div className="space-y-5">
                {isManager ? (
                  <form onSubmit={handleSaveMinutes} className="space-y-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    <p className="font-extrabold text-slate-800 uppercase text-[11px]">Manual Meeting Minutes</p>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Meeting Summary</label>
                      <textarea
                        rows={2}
                        value={minutesForm.summary}
                        onChange={(e) => setMinutesForm((p) => ({ ...p, summary: e.target.value }))}
                        placeholder="Concise summary of the meeting..."
                        className="w-full p-2.5 border border-slate-200 rounded-xl bg-white font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Discussion Points</label>
                      <textarea
                        rows={2}
                        value={minutesForm.discussion_points}
                        onChange={(e) => setMinutesForm((p) => ({ ...p, discussion_points: e.target.value }))}
                        placeholder="Key topics discussed..."
                        className="w-full p-2.5 border border-slate-200 rounded-xl bg-white font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Decisions Made</label>
                      <textarea
                        rows={2}
                        value={minutesForm.decisions_made}
                        onChange={(e) => setMinutesForm((p) => ({ ...p, decisions_made: e.target.value }))}
                        placeholder="Agreed decisions & owners..."
                        className="w-full p-2.5 border border-slate-200 rounded-xl bg-white font-semibold"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingMinutes}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-extrabold cursor-pointer disabled:opacity-60"
                      >
                        {savingMinutes ? 'Saving...' : 'Save Minutes'}
                      </button>
                    </div>
                  </form>
                ) : detailMeeting.minutes ? (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                    <p className="font-extrabold text-slate-800 uppercase text-[11px]">Meeting Minutes</p>
                    {detailMeeting.minutes.summary && (
                      <p><span className="font-bold">Summary:</span> {detailMeeting.minutes.summary}</p>
                    )}
                    {detailMeeting.minutes.discussion_points && (
                      <p><span className="font-bold">Discussion:</span> {detailMeeting.minutes.discussion_points}</p>
                    )}
                    {detailMeeting.minutes.decisions_made && (
                      <p><span className="font-bold">Decisions:</span> {detailMeeting.minutes.decisions_made}</p>
                    )}
                  </div>
                ) : (
                  <p className="text-slate-500 text-center py-3">No meeting minutes recorded yet.</p>
                )}

                {/* Action Items */}
                <div className="space-y-3">
                  <p className="font-extrabold text-slate-800 uppercase text-[11px] flex items-center gap-1.5">
                    <CheckSquare className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Action Items ({detailMeeting.action_items?.length || 0})</span>
                  </p>
                  {(detailMeeting.action_items || []).map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-0.5">
                        <p className="font-extrabold text-slate-900">{item.title}</p>
                        <p className="text-[11px] text-slate-500 font-semibold">
                          Owner: {item.responsible_person_name}
                          {item.deadline ? ` • Due: ${item.deadline}` : ''}
                          {item.scrum_task_title ? ` • Task: ${item.scrum_task_title}` : ''}
                        </p>
                      </div>
                      {(isManager || item.responsible_person_id === userSession?.id) ? (
                        <select
                          value={item.status}
                          onChange={(e) => handleUpdateActionItemStatus(item.id, e.target.value)}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-bold"
                        >
                          {['Open', 'In Progress', 'Completed', 'Blocked'].map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-slate-200 text-slate-700">
                          {item.status}
                        </span>
                      )}
                    </div>
                  ))}

                  {isManager && (
                    <form onSubmit={handleAddActionItem} className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-200/80 space-y-2.5">
                      <p className="font-extrabold text-indigo-900 text-[11px] uppercase">Add Action Item</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          required
                          value={actionItemForm.title}
                          onChange={(e) => setActionItemForm((p) => ({ ...p, title: e.target.value }))}
                          placeholder="Action item title..."
                          className="p-2 border border-slate-200 rounded-xl bg-white font-semibold"
                        />
                        <select
                          value={actionItemForm.responsible_person_id}
                          onChange={(e) => setActionItemForm((p) => ({ ...p, responsible_person_id: e.target.value }))}
                          className="p-2 border border-slate-200 rounded-xl bg-white font-semibold"
                        >
                          <option value="">Select owner...</option>
                          {(detailMeeting.invited_participants || allowedParticipants).map((p) => (
                            <option key={p.id} value={p.id}>{p.name} ({p.role})</option>
                          ))}
                        </select>
                        <select
                          value={actionItemForm.scrum_task_id}
                          onChange={(e) => setActionItemForm((p) => ({ ...p, scrum_task_id: e.target.value }))}
                          className="p-2 border border-slate-200 rounded-xl bg-white font-semibold"
                        >
                          <option value="">Optional linked ScrumTask...</option>
                          {projectTasks.map((tk) => (
                            <option key={tk.id} value={tk.id}>{tk.title} ({tk.status})</option>
                          ))}
                        </select>
                        <input
                          type="date"
                          value={actionItemForm.deadline}
                          onChange={(e) => setActionItemForm((p) => ({ ...p, deadline: e.target.value }))}
                          className="p-2 border border-slate-200 rounded-xl bg-white font-semibold"
                        />
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={savingActionItem}
                          className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-extrabold cursor-pointer disabled:opacity-60"
                        >
                          {savingActionItem ? 'Adding...' : '+ Add Action Item'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            )}

            <div className="flex justify-between items-center pt-2 border-t border-slate-200">
              {(detailMeeting.status === 'Scheduled' || detailMeeting.status === 'Ongoing') ? (
                <button
                  type="button"
                  onClick={() => {
                    const m = detailMeeting;
                    setDetailMeeting(null);
                    handleJoinMeeting(m);
                  }}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>Join Embedded Video Call</span>
                </button>
              ) : <div />}
              <button
                type="button"
                onClick={() => setDetailMeeting(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-extrabold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION DIALOG: END MEETING (SCRUM MASTER ONLY) */}
      {confirmEndMeeting && isManager && (
        <div className="fixed inset-0 z-[110] bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="p-6 rounded-3xl max-w-md w-full bg-white border border-slate-200 text-slate-900 shadow-2xl space-y-4 text-xs">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-black text-slate-900">End Meeting for Everyone?</h3>
                <p className="text-slate-600 leading-relaxed">
                  Are you sure you want to end <strong>{confirmEndMeeting.title}</strong>? This will record the server&apos;s actual end time and meeting duration, mark the meeting as <strong>Completed</strong>, and prevent participants from joining again.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfirmEndMeeting(null)}
                disabled={endingMeeting}
                className="px-4 py-2 rounded-xl font-bold text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmEndMeeting}
                disabled={endingMeeting}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <StopCircle className="w-3.5 h-3.5" />
                <span>{endingMeeting ? 'Ending Meeting...' : 'Confirm End Meeting'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MeetingsWorkspace;
