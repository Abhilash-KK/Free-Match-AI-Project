/* eslint-disable */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import Toast from '../Toast';
import NotificationCenter from '../NotificationCenter';
import MeetingsWorkspace from '../MeetingsWorkspace';
import ReportsAnalyticsWorkspace from '../ReportsAnalyticsWorkspace';
import { fetchNotifications } from '../../utils/notificationService';
import { getInitials } from '../../utils/avatarUtils';
import {
  LayoutDashboard,
  FolderKanban,
  Bell,
  UserCircle,
  LogOut,
  ChevronDown,
  ShieldCheck,
  Mail,
  Phone,
  Calendar,
  Menu,
  X,
  CheckCircle2,
  UserCog,
  AlertCircle,
  RefreshCw,
  Search,
  Briefcase,
  DollarSign,
  User,
  Clock,
  Eye,
  Users,
  MessageSquare,
  Activity,
  Send,
  FileText,
  Building2,
  Star,
  Lock,
  Layers,
  Plus,
  Edit3,
  AlertTriangle,
  CheckSquare,
  Video,
  BarChart3,
} from 'lucide-react';

const BACKEND_URL = (
  process.env.REACT_APP_BACKEND_URL ||
  process.env.REACT_APP_API_URL ||
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1'
    ? 'https://freematch-ai-backend.onrender.com'
    : 'http://localhost:8000')
).replace(/\/api\/?$/, '');

const ScrumMasterDashboard = ({ userSession, onSignOut }) => {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'projects' | 'team' | 'activities' | 'messages' | 'notifications' | 'profile'
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showLogoutConfirmModal, setShowLogoutConfirmModal] = useState(false);
  const [toast, setToast] = useState(null);
  const dropdownRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [account, setAccount] = useState(null);
  const [metrics, setMetrics] = useState({
    assigned_projects_count: 0,
    unread_notifications_count: 0,
    total_team_members_count: 0,
    active_contracts_count: 0,
    unread_messages_count: 0,
  });
  const [assignedProjects, setAssignedProjects] = useState([]);
  const [recentActivities, setRecentActivities] = useState([]);
  const [taskAlerts, setTaskAlerts] = useState([]);
  const [projectsError, setProjectsError] = useState('');
  const [projectSearch, setProjectSearch] = useState('');
  const [projectStatusFilter, setProjectStatusFilter] = useState('all');

  // Stage 4: Sprint & ScrumTask State
  const [projectSprints, setProjectSprints] = useState([]);
  const [sprintOverview, setSprintOverview] = useState({ total: 0, planned: 0, active: 0, completed: 0, cancelled: 0 });
  const [sprintStatusFilter, setSprintStatusFilter] = useState('all');
  const [sprintsLoading, setSprintsLoading] = useState(false);
  const [sprintsError, setSprintsError] = useState('');

  const [scrumTasks, setScrumTasks] = useState([]);
  const [taskBoard, setTaskBoard] = useState({ 'To Do': [], 'In Progress': [], 'Under Review': [], 'Blocked': [], 'Done': [] });
  const [taskOverview, setTaskOverview] = useState({ total: 0, todo: 0, in_progress: 0, under_review: 0, blocked: 0, done: 0, overdue: 0 });
  const [assignableFreelancers, setAssignableFreelancers] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [tasksError, setTasksError] = useState('');
  const [taskSprintFilter, setTaskSprintFilter] = useState('all');
  const [taskFreelancerFilter, setTaskFreelancerFilter] = useState('all');
  const [taskPriorityFilter, setTaskPriorityFilter] = useState('all');
  const [taskStatusFilter, setTaskStatusFilter] = useState('all');
  const [taskSearchQuery, setTaskSearchQuery] = useState('');
  const [taskOverdueOnly, setTaskOverdueOnly] = useState(false);

  const [showSprintModal, setShowSprintModal] = useState(false);
  const [editingSprint, setEditingSprint] = useState(null);
  const [sprintSaving, setSprintSaving] = useState(false);
  const [sprintForm, setSprintForm] = useState({
    name: '',
    objective: '',
    start_date: '',
    end_date: '',
    status: 'Planned',
  });

  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [taskSaving, setTaskSaving] = useState(false);
  const [taskCommentInput, setTaskCommentInput] = useState('');
  const [postingTaskComment, setPostingTaskComment] = useState(false);
  const [taskForm, setTaskForm] = useState({
    sprint_id: '',
    title: '',
    description: '',
    assigned_freelancer_id: '',
    priority: 'Medium',
    status: 'To Do',
    start_date: '',
    due_date: '',
    blocker_description: '',
  });

  // Active workspace project selector for Team / Activities / Messages tabs
  const [workspaceProjectId, setWorkspaceProjectId] = useState(null);
  const [projectTeam, setProjectTeam] = useState({ client: null, freelancers: [], contracts: [], communication_recipients: [] });
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamError, setTeamError] = useState('');

  const [projectActivities, setProjectActivities] = useState([]);
  const [projectNotifications, setProjectNotifications] = useState([]);
  const [activitySummary, setActivitySummary] = useState({
    total_activities: 0,
    contracts_count: 0,
    milestones_count: 0,
    tasks_count: 0,
    notifications_count: 0,
  });
  const [activitiesLoading, setActivitiesLoading] = useState(false);
  const [activitiesError, setActivitiesError] = useState('');
  const [activityCategoryFilter, setActivityCategoryFilter] = useState('all');

  // Project-scoped communication state
  const [chatRecipients, setChatRecipients] = useState([]);
  const [selectedRecipientId, setSelectedRecipientId] = useState(null);
  const [projectMessages, setProjectMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const chatEndRef = useRef(null);

  // Project Detail modal state
  const [selectedProject, setSelectedProject] = useState(null);
  const [selectedProjectDetail, setSelectedProjectDetail] = useState(null);
  const [projectDetailTab, setProjectDetailTab] = useState('overview'); // 'overview' | 'team' | 'activity'
  const [projectDetailLoading, setProjectDetailLoading] = useState(false);
  const [notifications, setNotifications] = useState([]);

  const currentUserId = (userSession?.user_id || userSession?.username || userSession?.email || '').toString().trim();
  const displayName = account?.name || userSession?.name || userSession?.first_name || 'Scrum Master';

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowProfileDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadDashboardData = useCallback(async () => {
    if (!userSession?.token) {
      setAuthError('Missing authentication token. Please sign in again as Scrum Master.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setAuthError('');
    setProjectsError('');
    try {
      const [dashRes, projRes] = await Promise.all([
        fetch(`${BACKEND_URL}/api/scrum-master/dashboard/`, {
          headers: { Authorization: `Bearer ${userSession.token}` },
        }),
        fetch(`${BACKEND_URL}/api/scrum-master/projects/`, {
          headers: { Authorization: `Bearer ${userSession.token}` },
        }),
      ]);
      const data = await dashRes.json().catch(() => ({}));
      if (!dashRes.ok) {
        setAuthError(data.detail || data.error || 'Unable to load Scrum Master dashboard.');
      } else {
        if (data.account) setAccount(data.account);
        if (data.metrics) setMetrics(data.metrics);
        if (Array.isArray(data.assigned_projects)) {
          setAssignedProjects(data.assigned_projects);
          if (data.assigned_projects.length > 0) {
            setWorkspaceProjectId((prev) => {
              const stillExists = data.assigned_projects.some((p) => String(p.id) === String(prev));
              return stillExists ? prev : data.assigned_projects[0].id;
            });
          } else {
            setWorkspaceProjectId(null);
          }
        }
        if (Array.isArray(data.recent_activities)) {
          setRecentActivities(data.recent_activities);
        }
        if (Array.isArray(data.task_alerts)) {
          setTaskAlerts(data.task_alerts);
        }
      }

      if (projRes.ok) {
        const pData = await projRes.json().catch(() => ({}));
        if (Array.isArray(pData.projects)) {
          setAssignedProjects(pData.projects);
          setMetrics((prev) => ({ ...prev, assigned_projects_count: pData.count ?? pData.projects.length }));
        }
      } else if (dashRes.ok) {
        const pErr = await projRes.json().catch(() => ({}));
        setProjectsError(pErr.error || pErr.detail || 'Unable to load assigned projects.');
      }
    } catch (err) {
      setAuthError('Unable to reach backend server.');
    } finally {
      setLoading(false);
    }
  }, [userSession?.token]);

  const loadProjectTeam = useCallback(async (projectId) => {
    if (!projectId || !userSession?.token) {
      setProjectTeam({ client: null, freelancers: [], contracts: [], communication_recipients: [] });
      return;
    }
    setTeamLoading(true);
    setTeamError('');
    try {
      const res = await fetch(`${BACKEND_URL}/api/scrum-master/projects/${projectId}/team/`, {
        headers: { Authorization: `Bearer ${userSession.token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTeamError(data.error || data.detail || 'Unable to load project team members.');
        setProjectTeam({ client: null, freelancers: [], contracts: [], communication_recipients: [] });
      } else {
        setProjectTeam({
          client: data.client || null,
          freelancers: Array.isArray(data.freelancers) ? data.freelancers : [],
          contracts: Array.isArray(data.contracts) ? data.contracts : [],
          communication_recipients: Array.isArray(data.communication_recipients) ? data.communication_recipients : [],
        });
      }
    } catch (err) {
      setTeamError('Network error while loading project team.');
    } finally {
      setTeamLoading(false);
    }
  }, [userSession?.token]);

  const loadProjectActivities = useCallback(async (projectId) => {
    if (!projectId || !userSession?.token) {
      setProjectActivities([]);
      setProjectNotifications([]);
      return;
    }
    setActivitiesLoading(true);
    setActivitiesError('');
    try {
      const res = await fetch(`${BACKEND_URL}/api/scrum-master/projects/${projectId}/activities/`, {
        headers: { Authorization: `Bearer ${userSession.token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActivitiesError(data.error || data.detail || 'Unable to load project activities.');
        setProjectActivities([]);
        setProjectNotifications([]);
      } else {
        setProjectActivities(Array.isArray(data.activities) ? data.activities : []);
        setProjectNotifications(Array.isArray(data.notifications) ? data.notifications : []);
        if (data.summary) setActivitySummary(data.summary);
      }
    } catch (err) {
      setActivitiesError('Network error while loading project activities.');
    } finally {
      setActivitiesLoading(false);
    }
  }, [userSession?.token]);

  const loadProjectMessages = useCallback(async (projectId, recipientId = null) => {
    if (!projectId || !userSession?.token) {
      setChatRecipients([]);
      setProjectMessages([]);
      return;
    }
    setMessagesLoading(true);
    setMessagesError('');
    try {
      let url = `${BACKEND_URL}/api/scrum-master/projects/${projectId}/messages/`;
      if (recipientId) {
        url += `?recipient_id=${encodeURIComponent(recipientId)}`;
      }
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${userSession.token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessagesError(data.error || data.detail || 'Unable to load project communication.');
        setChatRecipients([]);
        setProjectMessages([]);
      } else {
        const recips = Array.isArray(data.recipients) ? data.recipients : [];
        setChatRecipients(recips);
        setProjectMessages(Array.isArray(data.messages) ? data.messages : []);
        if (!recipientId && recips.length > 0) {
          setSelectedRecipientId((prev) => {
            const matches = recips.some((r) => String(r.id) === String(prev));
            return matches ? prev : recips[0].id;
          });
        }
      }
    } catch (err) {
      setMessagesError('Network error while loading project messages.');
    } finally {
      setMessagesLoading(false);
    }
  }, [userSession?.token]);

  const loadProjectSprintsAndTasks = useCallback(async (projectId) => {
    if (!projectId || !userSession?.token) {
      setProjectSprints([]);
      setScrumTasks([]);
      return;
    }
    setSprintsLoading(true);
    setTasksLoading(true);
    setSprintsError('');
    setTasksError('');
    try {
      const params = new URLSearchParams();
      if (taskSprintFilter !== 'all') params.set('sprint_id', taskSprintFilter);
      if (taskFreelancerFilter !== 'all') params.set('freelancer_id', taskFreelancerFilter);
      if (taskPriorityFilter !== 'all') params.set('priority', taskPriorityFilter);
      if (taskStatusFilter !== 'all') params.set('status', taskStatusFilter);
      if (taskSearchQuery.trim()) params.set('search', taskSearchQuery.trim());
      if (taskOverdueOnly) params.set('overdue', 'true');

      const [spRes, tkRes] = await Promise.all([
        fetch(`${BACKEND_URL}/api/scrum-master/projects/${projectId}/sprints/`, {
          headers: { Authorization: `Bearer ${userSession.token}` },
        }),
        fetch(`${BACKEND_URL}/api/scrum-master/projects/${projectId}/tasks/?${params.toString()}`, {
          headers: { Authorization: `Bearer ${userSession.token}` },
        }),
      ]);
      const spData = await spRes.json().catch(() => ({}));
      if (!spRes.ok) {
        setSprintsError(spData.error || spData.detail || 'Unable to load sprints.');
        setProjectSprints([]);
      } else {
        setProjectSprints(Array.isArray(spData.sprints) ? spData.sprints : []);
        if (spData.sprint_overview) setSprintOverview(spData.sprint_overview);
      }

      const tkData = await tkRes.json().catch(() => ({}));
      if (!tkRes.ok) {
        setTasksError(tkData.error || tkData.detail || 'Unable to load tasks.');
        setScrumTasks([]);
      } else {
        setScrumTasks(Array.isArray(tkData.tasks) ? tkData.tasks : []);
        if (tkData.board) setTaskBoard(tkData.board);
        if (tkData.task_overview) setTaskOverview(tkData.task_overview);
        setAssignableFreelancers(Array.isArray(tkData.assignable_freelancers) ? tkData.assignable_freelancers : []);
      }
    } catch (err) {
      setSprintsError('Network error loading sprints and tasks.');
      setTasksError('Network error loading sprints and tasks.');
    } finally {
      setSprintsLoading(false);
      setTasksLoading(false);
    }
  }, [
    userSession?.token,
    taskSprintFilter,
    taskFreelancerFilter,
    taskPriorityFilter,
    taskStatusFilter,
    taskSearchQuery,
    taskOverdueOnly,
  ]);

  useEffect(() => {
    if (!workspaceProjectId || !userSession?.token) return;
    if (activeTab === 'team') {
      loadProjectTeam(workspaceProjectId);
    } else if (activeTab === 'activities') {
      loadProjectActivities(workspaceProjectId);
    } else if (activeTab === 'messages') {
      loadProjectMessages(workspaceProjectId, selectedRecipientId);
    } else if (activeTab === 'sprints_tasks') {
      loadProjectSprintsAndTasks(workspaceProjectId);
    }
  }, [
    activeTab,
    workspaceProjectId,
    selectedRecipientId,
    userSession?.token,
    loadProjectTeam,
    loadProjectActivities,
    loadProjectMessages,
    loadProjectSprintsAndTasks,
  ]);

  const openCreateSprintModal = () => {
    setEditingSprint(null);
    setSprintForm({
      name: '',
      objective: '',
      start_date: '',
      end_date: '',
      status: 'Planned',
    });
    setShowSprintModal(true);
  };

  const openEditSprintModal = (sp) => {
    setEditingSprint(sp);
    setSprintForm({
      name: sp.name || '',
      objective: sp.objective || '',
      start_date: sp.start_date || '',
      end_date: sp.end_date || '',
      status: sp.status || 'Planned',
    });
    setShowSprintModal(true);
  };

  const handleSaveSprint = async (e) => {
    e.preventDefault();
    if (!workspaceProjectId || !userSession?.token) return;
    setSprintSaving(true);
    try {
      const url = editingSprint
        ? `${BACKEND_URL}/api/scrum-master/projects/${workspaceProjectId}/sprints/${editingSprint.id}/`
        : `${BACKEND_URL}/api/scrum-master/projects/${workspaceProjectId}/sprints/`;
      const method = editingSprint ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userSession.token}`,
        },
        body: JSON.stringify(sprintForm),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast({ message: data.error || data.detail || 'Failed to save sprint.', type: 'error' });
      } else {
        setToast({ message: data.message || 'Sprint saved successfully.', type: 'success' });
        setShowSprintModal(false);
        setEditingSprint(null);
        loadProjectSprintsAndTasks(workspaceProjectId);
        loadDashboardData();
      }
    } catch (err) {
      setToast({ message: 'Network error while saving sprint.', type: 'error' });
    } finally {
      setSprintSaving(false);
    }
  };

  const openCreateTaskModal = (presetSprintId = '') => {
    setEditingTask(null);
    setTaskCommentInput('');
    const defaultSprintId = presetSprintId || (projectSprints[0]?.id ? String(projectSprints[0].id) : '');
    setTaskForm({
      sprint_id: defaultSprintId,
      title: '',
      description: '',
      assigned_freelancer_id: '',
      priority: 'Medium',
      status: 'To Do',
      start_date: '',
      due_date: '',
      blocker_description: '',
    });
    setShowTaskModal(true);
  };

  const openEditTaskModal = (t) => {
    setEditingTask(t);
    setTaskCommentInput('');
    setTaskForm({
      sprint_id: t.sprint_id ? String(t.sprint_id) : '',
      title: t.title || '',
      description: t.description || '',
      assigned_freelancer_id: t.assigned_freelancer_id ? String(t.assigned_freelancer_id) : '',
      priority: t.priority || 'Medium',
      status: t.status || 'To Do',
      start_date: t.start_date || '',
      due_date: t.due_date || '',
      blocker_description: t.blocker_description || '',
    });
    setShowTaskModal(true);
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    if (!workspaceProjectId || !userSession?.token) return;
    setTaskSaving(true);
    try {
      const payload = {
        ...taskForm,
        assigned_freelancer_id: taskForm.assigned_freelancer_id || null,
        start_date: taskForm.start_date || null,
        due_date: taskForm.due_date || null,
      };
      const url = editingTask
        ? `${BACKEND_URL}/api/scrum-master/projects/${workspaceProjectId}/tasks/${editingTask.id}/`
        : `${BACKEND_URL}/api/scrum-master/projects/${workspaceProjectId}/tasks/`;
      const method = editingTask ? 'PATCH' : 'POST';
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
        setToast({ message: data.error || data.detail || 'Failed to save task.', type: 'error' });
      } else {
        setToast({ message: data.message || 'Task saved successfully.', type: 'success' });
        setShowTaskModal(false);
        setEditingTask(null);
        loadProjectSprintsAndTasks(workspaceProjectId);
        loadDashboardData();
      }
    } catch (err) {
      setToast({ message: 'Network error while saving task.', type: 'error' });
    } finally {
      setTaskSaving(false);
    }
  };

  const handleQuickTaskStatusChange = async (taskId, newStatus) => {
    if (!workspaceProjectId || !userSession?.token) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/scrum-master/projects/${workspaceProjectId}/tasks/${taskId}/`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userSession.token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast({ message: data.error || 'Failed to update task status.', type: 'error' });
      } else {
        setToast({ message: `Moved task to '${newStatus}'.`, type: 'info' });
        loadProjectSprintsAndTasks(workspaceProjectId);
        loadDashboardData();
      }
    } catch (err) {
      setToast({ message: 'Network error updating task status.', type: 'error' });
    }
  };

  const handleAddTaskComment = async (e) => {
    e.preventDefault();
    const text = taskCommentInput.trim();
    if (!text || !editingTask || !workspaceProjectId || !userSession?.token) return;
    setPostingTaskComment(true);
    try {
      const res = await fetch(
        `${BACKEND_URL}/api/scrum-master/projects/${workspaceProjectId}/tasks/${editingTask.id}/updates/`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userSession.token}`,
          },
          body: JSON.stringify({ comment: text }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.task) {
        setEditingTask(data.task);
        setTaskCommentInput('');
        loadProjectSprintsAndTasks(workspaceProjectId);
      } else {
        setToast({ message: data.error || 'Unable to post update.', type: 'error' });
      }
    } catch (err) {
      setToast({ message: 'Network error posting comment.', type: 'error' });
    } finally {
      setPostingTaskComment(false);
    }
  };

  const handleSelectChatRecipient = async (recip) => {
    if (!recip || !workspaceProjectId || !userSession?.token) return;
    setSelectedRecipientId(recip.id);
    if (recip.unread_count > 0) {
      try {
        await fetch(`${BACKEND_URL}/api/scrum-master/projects/${workspaceProjectId}/messages/mark-read/`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userSession.token}`,
          },
          body: JSON.stringify({ sender_id: recip.id }),
        });
        loadDashboardData();
      } catch (e) {}
    }
  };

  const handleSendProjectMessage = async (e) => {
    e.preventDefault();
    const content = messageInput.trim();
    if (!content || !workspaceProjectId || !selectedRecipientId || !userSession?.token) return;
    setSendingMessage(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/scrum-master/projects/${workspaceProjectId}/messages/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userSession.token}`,
        },
        body: JSON.stringify({
          receiver_id: selectedRecipientId,
          content,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast({ message: data.error || data.detail || 'Unable to send message.', type: 'error' });
      } else {
        setMessageInput('');
        if (data.data) {
          setProjectMessages((prev) => [...prev, data.data]);
        } else {
          loadProjectMessages(workspaceProjectId, selectedRecipientId);
        }
        loadDashboardData();
        setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
      }
    } catch (err) {
      setToast({ message: 'Network error while sending message.', type: 'error' });
    } finally {
      setSendingMessage(false);
    }
  };

  const handleJumpToWorkspaceTab = (proj, targetTab, recipientId = null) => {
    if (!proj) return;
    setWorkspaceProjectId(proj.id);
    if (recipientId) setSelectedRecipientId(recipientId);
    setSelectedProject(null);
    setActiveTab(targetTab);
  };

  const handleOpenProjectDetail = async (proj, initialTab = 'overview') => {
    if (!proj || !userSession?.token) return;
    setSelectedProject(proj);
    setSelectedProjectDetail(null);
    setProjectDetailTab(initialTab);
    setProjectDetailLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/scrum-master/projects/${proj.id}/`, {
        headers: { Authorization: `Bearer ${userSession.token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.project) {
        setSelectedProject(data.project);
        setSelectedProjectDetail(data);
      } else if (!res.ok) {
        setToast({ message: data.error || data.detail || 'Access denied for this project.', type: 'error' });
        setSelectedProject(null);
      }
    } catch (err) {
      setToast({ message: 'Unable to fetch project details.', type: 'error' });
    } finally {
      setProjectDetailLoading(false);
    }
  };

  const loadLiveNotifications = useCallback(async () => {
    if (!currentUserId) return;
    const list = await fetchNotifications(currentUserId);
    setNotifications(Array.isArray(list) ? list : []);
  }, [currentUserId]);

  useEffect(() => {
    loadDashboardData();
    loadLiveNotifications();
    const handleNotifEvent = () => {
      loadLiveNotifications();
      loadDashboardData();
    };
    window.addEventListener('freematch_notification_event', handleNotifEvent);
    return () => window.removeEventListener('freematch_notification_event', handleNotifEvent);
  }, [loadDashboardData, loadLiveNotifications]);

  const unreadNotifCount = notifications.length > 0
    ? notifications.filter((n) => !n.is_read).length
    : (metrics.unread_notifications_count || 0);

  const alertBadgeCount = (metrics.blocked_tasks_count || 0) + (metrics.overdue_tasks_count || 0);

  const navItems = [
    { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
    { id: 'projects', label: 'Assigned Projects', icon: FolderKanban, badge: metrics.assigned_projects_count || null },
    { id: 'sprints_tasks', label: 'Sprints & Tasks', icon: Layers, badge: alertBadgeCount || null },
    { id: 'meetings', label: 'Meetings', icon: Video },
    { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
    { id: 'team', label: 'Team Members', icon: Users, badge: metrics.total_team_members_count || null },
    { id: 'activities', label: 'Project Activity', icon: Activity },
    { id: 'messages', label: 'Project Chat', icon: MessageSquare, badge: metrics.unread_messages_count || null },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotifCount || null },
  ];

  return (
    <div className="min-h-screen flex bg-[#f4f7fc] text-slate-900 font-sans relative">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      {/* Mobile Sidebar Backdrop */}
      {mobileSidebarOpen && (
        <div
          onClick={() => setMobileSidebarOpen(false)}
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40 lg:hidden"
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200/80 flex flex-col justify-between p-5 transition-transform duration-300 lg:static lg:translate-x-0 ${
          mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="space-y-7">
          {/* Brand Header */}
          <div className="flex items-center justify-between px-2">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center shadow-md shadow-blue-500/20">
                <UserCog className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="font-extrabold text-base tracking-tight text-blue-600">FreeMatch AI</h1>
                <p className="text-[11px] text-slate-500 font-bold tracking-wider uppercase">Scrum Master</p>
              </div>
            </div>
            <button
              onClick={() => setMobileSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1 text-xs font-semibold">
            {navItems.map((item) => {
              const IconComp = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all cursor-pointer font-bold ${
                    activeTab === item.id
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center space-x-2.5">
                    <IconComp className="w-4 h-4" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span className="bg-rose-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account Section */}
        <div className="pt-6 border-t border-slate-200 space-y-1 text-xs font-semibold">
          <p className="px-3 text-xs font-extrabold text-slate-500 uppercase tracking-wider mb-1.5">ACCOUNT</p>
          <button
            onClick={() => {
              setActiveTab('profile');
              setMobileSidebarOpen(false);
            }}
            className={`w-full flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl transition-all cursor-pointer font-bold ${
              activeTab === 'profile' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <UserCircle className="w-4 h-4" />
            <span>View Profile</span>
          </button>
          <button
            onClick={() => setShowLogoutConfirmModal(true)}
            className="w-full flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl transition-all cursor-pointer font-bold text-rose-600 hover:bg-rose-50"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* MAIN WORKSPACE */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-[#f4f7fc]">
        {/* Top Control Bar */}
        <header className="sticky top-0 z-30 px-4 sm:px-8 py-3.5 border-b border-slate-200/80 bg-[#f4f7fc]/90 backdrop-blur-md flex items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                Scrum Master Workspace
              </h2>
              <p className="text-xs text-slate-500 font-medium hidden sm:block">
                Coordinate delivery across Admin-assigned projects
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={() => loadDashboardData()}
              className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-blue-600 hover:border-blue-300 transition-all cursor-pointer"
              title="Refresh dashboard"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              onClick={() => setActiveTab('notifications')}
              className="relative p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-blue-600 hover:border-blue-300 transition-all cursor-pointer"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                  {unreadNotifCount}
                </span>
              )}
            </button>

            {/* Profile Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setShowProfileDropdown((prev) => !prev)}
                className="flex items-center space-x-2.5 bg-white border border-slate-200 rounded-2xl px-3 py-1.5 hover:border-blue-300 transition-all cursor-pointer"
              >
                <div className="w-7 h-7 rounded-xl bg-blue-600 text-white flex items-center justify-center text-xs font-extrabold">
                  {getInitials(displayName)}
                </div>
                <div className="text-left hidden sm:block">
                  <p className="text-xs font-extrabold text-slate-900 leading-tight">{displayName}</p>
                  <p className="text-[11px] font-semibold text-blue-600 leading-tight">Scrum Master</p>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-500" />
              </button>

              {showProfileDropdown && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl border border-slate-200 shadow-xl py-2 z-50">
                  <div className="px-4 py-2 border-b border-slate-100">
                    <p className="text-xs font-extrabold text-slate-900 truncate">{displayName}</p>
                    <p className="text-[11px] text-slate-500 truncate">{account?.email || userSession?.email}</p>
                  </div>
                  <button
                    onClick={() => {
                      setActiveTab('profile');
                      setShowProfileDropdown(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center space-x-2 cursor-pointer"
                  >
                    <UserCircle className="w-4 h-4" />
                    <span>View Profile</span>
                  </button>
                  <button
                    onClick={() => {
                      setShowProfileDropdown(false);
                      setShowLogoutConfirmModal(true);
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center space-x-2 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Auth Error Banner */}
        {authError && (
          <div className="mx-4 sm:mx-8 mt-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center justify-between gap-3">
            <span className="flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{authError}</span>
            </span>
            <button
              onClick={onSignOut}
              className="px-3 py-1.5 bg-rose-600 text-white rounded-xl text-xs font-extrabold cursor-pointer shrink-0"
            >
              Sign In Again
            </button>
          </div>
        )}

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="p-4 sm:p-8 space-y-6">
            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-extrabold border border-blue-100">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Verified Scrum Master Account</span>
                </span>
                <h2 className="editorial-page-title text-slate-900">
                  Welcome, {displayName}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 font-medium max-w-2xl">
                  Your Scrum Master account is active. Monitor your Admin-assigned projects, client information, budgets, timelines, and delivery progress here.
                </p>
              </div>
              <div className="flex items-center space-x-2 px-4 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-extrabold shrink-0">
                <CheckCircle2 className="w-4 h-4" />
                <span>Status: {account?.status || 'Active'}</span>
              </div>
            </div>

            {/* Real Database Metrics (Zero Mock Data) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Assigned Projects</p>
                <p className="text-3xl font-black text-slate-900">
                  {loading ? '—' : metrics.assigned_projects_count}
                </p>
                <p className="text-xs text-slate-500 font-medium">
                  Active projects assigned by Administrator
                </p>
              </div>

              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Team Members</p>
                <p className="text-3xl font-black text-indigo-600">
                  {loading ? '—' : (metrics.total_team_members_count ?? 0)}
                </p>
                <p className="text-xs text-slate-500 font-medium">
                  Clients &amp; hired freelancers across your projects
                </p>
              </div>

              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Active Contracts</p>
                <p className="text-3xl font-black text-emerald-600">
                  {loading ? '—' : (metrics.active_contracts_count ?? 0)}
                </p>
                <p className="text-xs text-slate-500 font-medium">
                  Live delivery contracts under coordination
                </p>
              </div>

              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Unread Alerts &amp; Chat</p>
                <p className="text-3xl font-black text-blue-600">
                  {loading ? '—' : (unreadNotifCount + (metrics.unread_messages_count ?? 0))}
                </p>
                <p className="text-xs text-slate-500 font-medium">
                  {unreadNotifCount} notifications • {metrics.unread_messages_count ?? 0} project messages
                </p>
              </div>
            </div>

            {/* Stage 4: Blocker & Overdue Task Alerts */}
            {taskAlerts.length > 0 && (
              <div className="bg-rose-50/80 border border-rose-200 rounded-3xl p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                    <div>
                      <h3 className="text-sm font-extrabold text-rose-900">
                        Sprint Blocker &amp; Overdue Alerts ({taskAlerts.length})
                      </h3>
                      <p className="text-xs text-rose-700 font-medium">
                        {metrics.blocked_tasks_count ?? 0} blocked • {metrics.overdue_tasks_count ?? 0} overdue across your assigned projects
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setActiveTab('sprints_tasks')}
                    className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-extrabold cursor-pointer self-start sm:self-auto"
                  >
                    Open Sprint Board
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {taskAlerts.slice(0, 4).map((al) => (
                    <div key={al.id} className="bg-white p-3.5 rounded-2xl border border-rose-200/80 flex items-start justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <p className="font-extrabold text-slate-900">{al.title}</p>
                        <p className="text-[11px] text-slate-500 font-semibold">
                          {al.project_title} • {al.sprint_name} • {al.assigned_freelancer_name}
                        </p>
                        {al.blocker_description && (
                          <p className="text-[11px] text-rose-700 font-semibold">Blocker: {al.blocker_description}</p>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        {al.status === 'Blocked' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-700">
                            Blocked
                          </span>
                        )}
                        {al.is_overdue && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800">
                            Overdue
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Assigned Projects Preview */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-slate-900">Assigned Projects</h3>
                <button
                  onClick={() => setActiveTab('projects')}
                  className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  View All
                </button>
              </div>
              {loading ? (
                <div className="p-8 text-center text-xs font-semibold text-slate-500">
                  Loading assigned projects...
                </div>
              ) : projectsError ? (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {projectsError}
                </div>
              ) : assignedProjects.length === 0 ? (
                <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-2">
                  <FolderKanban className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-sm font-bold text-slate-700">No projects assigned yet</p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    An Administrator will assign approved projects to your Scrum Master account. Assigned projects will appear here automatically.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {assignedProjects.map((proj) => (
                    <div
                      key={proj.id}
                      className="p-5 rounded-2xl border border-slate-200 hover:border-blue-300 transition-all bg-slate-50/40 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-extrabold uppercase tracking-wide text-blue-600">
                            {proj.category || 'Project'}
                          </span>
                          <h4 className="text-sm font-extrabold text-slate-900 mt-0.5">{proj.title}</h4>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-50 text-emerald-700 shrink-0">
                          {proj.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {proj.description || 'No project description provided.'}
                      </p>
                      <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 font-semibold pt-1">
                        <span className="flex items-center space-x-1.5">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          <span>Client: {proj.client?.name || proj.client_name}</span>
                        </span>
                        <span className="flex items-center space-x-1.5">
                          <DollarSign className="w-3.5 h-3.5 text-slate-400" />
                          <span>Budget: {proj.budget || 'Negotiable'}</span>
                        </span>
                        <span className="flex items-center space-x-1.5">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          <span>Team: {proj.team_count ?? 1} member(s)</span>
                        </span>
                        <span className="flex items-center space-x-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>Assigned: {proj.assigned_at_display || 'Recently'}</span>
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-bold">
                          <span className="text-slate-500">Progress ({proj.contract_status || 'No Contract Yet'})</span>
                          <span className="text-slate-800">{proj.progress ?? 0}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-600 rounded-full transition-all"
                            style={{ width: `${Math.min(100, Math.max(0, proj.progress ?? 0))}%` }}
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap justify-end gap-2 pt-1">
                        <button
                          onClick={() => handleJumpToWorkspaceTab(proj, 'team')}
                          className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold bg-white border border-slate-200 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
                        >
                          <Users className="w-3 h-3" />
                          <span>Team</span>
                        </button>
                        <button
                          onClick={() => handleJumpToWorkspaceTab(proj, 'messages')}
                          className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold bg-white border border-slate-200 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>Chat</span>
                        </button>
                        <button
                          onClick={() => handleOpenProjectDetail(proj)}
                          className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspect</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Activity Stream Across Assigned Projects */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Recent Project Activity</h3>
                  <p className="text-xs text-slate-500 font-medium">Live status, team, milestone, and task updates across your assigned projects</p>
                </div>
                {assignedProjects.length > 0 && (
                  <button
                    onClick={() => setActiveTab('activities')}
                    className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                  >
                    Open Activity Log
                  </button>
                )}
              </div>
              {loading ? (
                <p className="text-xs text-slate-500 font-semibold py-4">Loading recent updates...</p>
              ) : recentActivities.length === 0 ? (
                <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs text-slate-500 font-semibold">
                  No project activities recorded yet. Updates appear automatically as assigned projects progress.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {recentActivities.slice(0, 6).map((act) => (
                    <div key={act.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-slate-100 text-slate-700">
                            {act.category}
                          </span>
                          <span className="font-extrabold text-slate-900">{act.title}</span>
                          {act.project_title && (
                            <span className="text-[11px] font-bold text-blue-600">• {act.project_title}</span>
                          )}
                        </div>
                        <p className="text-slate-600">{act.description}</p>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                        {act.timestamp_display}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ASSIGNED PROJECTS TAB */}
        {activeTab === 'projects' && (
          <div className="p-4 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="editorial-page-title text-slate-900">Assigned Projects</h2>
                <p className="text-xs text-slate-500 font-medium mt-1">
                  Projects explicitly assigned to you by the platform Administrator ({assignedProjects.length} active).
                </p>
              </div>
              <button
                onClick={loadDashboardData}
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-extrabold text-slate-700 inline-flex items-center space-x-1.5 cursor-pointer self-start sm:self-auto"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {/* Search & Status Filter */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'Open', label: 'Open' },
                  { id: 'In Progress', label: 'In Progress' },
                  { id: 'Completed', label: 'Completed' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setProjectStatusFilter(tab.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                      projectStatusFilter === tab.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={projectSearch}
                  onChange={(e) => setProjectSearch(e.target.value)}
                  placeholder="Search assigned projects or clients..."
                  className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs">
              {loading ? (
                <div className="py-10 text-center text-xs font-semibold text-slate-500">
                  Loading assigned projects...
                </div>
              ) : projectsError ? (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center justify-between">
                  <span>{projectsError}</span>
                  <button
                    onClick={loadDashboardData}
                    className="px-3 py-1.5 bg-rose-600 text-white rounded-xl text-xs font-extrabold cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              ) : assignedProjects.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <FolderKanban className="w-10 h-10 text-slate-400 mx-auto" />
                  <p className="text-sm font-extrabold text-slate-800">No assigned projects yet</p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Once the Administrator assigns an approved project to your account, its full details will appear here.
                  </p>
                </div>
              ) : (() => {
                const pq = projectSearch.trim().toLowerCase();
                const filtered = assignedProjects.filter((proj) => {
                  if (projectStatusFilter !== 'all' && (proj.status || '').toLowerCase() !== projectStatusFilter.toLowerCase()) {
                    return false;
                  }
                  if (!pq) return true;
                  return (
                    (proj.title || '').toLowerCase().includes(pq) ||
                    (proj.description || '').toLowerCase().includes(pq) ||
                    (proj.client?.name || proj.client_name || '').toLowerCase().includes(pq)
                  );
                });
                if (filtered.length === 0) {
                  return (
                    <div className="py-8 text-center text-xs font-semibold text-slate-500">
                      No assigned projects match your search or status filter.
                    </div>
                  );
                }
                return (
                  <div className="space-y-4">
                    {filtered.map((proj) => (
                      <div
                        key={proj.id}
                        className="p-5 rounded-2xl border border-slate-200 hover:border-blue-300 transition-all space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-blue-50 text-blue-700">
                                {proj.category || 'Software Development'}
                              </span>
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-50 text-emerald-700">
                                {proj.status}
                              </span>
                            </div>
                            <h3 className="text-base font-extrabold text-slate-900">{proj.title}</h3>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
                            <button
                              onClick={() => handleJumpToWorkspaceTab(proj, 'sprints_tasks')}
                              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-extrabold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 cursor-pointer"
                            >
                              <Layers className="w-3.5 h-3.5" />
                              <span>Sprints &amp; Board</span>
                            </button>
                            <button
                              onClick={() => handleJumpToWorkspaceTab(proj, 'meetings')}
                              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-extrabold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer"
                            >
                              <Video className="w-3.5 h-3.5" />
                              <span>Meetings</span>
                            </button>
                            <button
                              onClick={() => handleJumpToWorkspaceTab(proj, 'reports')}
                              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-extrabold bg-blue-50 hover:bg-blue-100 text-blue-700 cursor-pointer"
                            >
                              <BarChart3 className="w-3.5 h-3.5" />
                              <span>Reports</span>
                            </button>
                            <button
                              onClick={() => handleJumpToWorkspaceTab(proj, 'team')}
                              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-extrabold bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 cursor-pointer"
                            >
                              <Users className="w-3.5 h-3.5" />
                              <span>Team ({proj.team_count ?? 1})</span>
                            </button>
                            <button
                              onClick={() => handleJumpToWorkspaceTab(proj, 'activities')}
                              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-extrabold bg-slate-100 hover:bg-amber-50 hover:text-amber-700 text-slate-700 cursor-pointer"
                            >
                              <Activity className="w-3.5 h-3.5" />
                              <span>Activity</span>
                            </button>
                            <button
                              onClick={() => handleJumpToWorkspaceTab(proj, 'messages')}
                              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-extrabold bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 cursor-pointer"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>Chat</span>
                            </button>
                            <button
                              onClick={() => handleOpenProjectDetail(proj)}
                              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>View Project Details</span>
                            </button>
                          </div>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">
                          {proj.description || 'No description provided.'}
                        </p>

                        {Array.isArray(proj.skills) && proj.skills.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {proj.skills.map((skill, idx) => (
                              <span
                                key={`${proj.id}_skill_${idx}`}
                                className="px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200"
                              >
                                {skill}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs bg-slate-50 p-3.5 rounded-2xl border border-slate-200/70">
                          <div>
                            <p className="text-[11px] font-bold text-slate-500">Client</p>
                            <p className="font-extrabold text-slate-900">{proj.client?.name || proj.client_name}</p>
                            {(proj.client?.email || proj.client_email) && (
                              <p className="text-[11px] text-slate-500 truncate">{proj.client?.email || proj.client_email}</p>
                            )}
                          </div>
                          <div>
                            <p className="text-[11px] font-bold text-slate-500">Budget &amp; Duration</p>
                            <p className="font-extrabold text-slate-900">{proj.budget || 'Negotiable'}</p>
                            <p className="text-[11px] text-slate-500">{proj.duration || 'Flexible timeline'}</p>
                          </div>
                          <div>
                            <p className="text-[11px] font-bold text-slate-500">Assigned Date</p>
                            <p className="font-extrabold text-slate-900">{proj.assigned_at_display || 'Recently'}</p>
                          </div>
                          <div>
                            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-1">
                              <span>Progress</span>
                              <span className="text-slate-900 font-extrabold">{proj.progress ?? 0}%</span>
                            </div>
                            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden mt-1.5">
                              <div
                                className="h-full bg-blue-600 rounded-full transition-all"
                                style={{ width: `${Math.min(100, Math.max(0, proj.progress ?? 0))}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* TEAM MEMBERS TAB */}
        {activeTab === 'team' && (
          <div className="p-4 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="editorial-page-title text-slate-900">Project Team Members</h2>
                <p className="text-xs text-slate-500 font-medium mt-1">
                  Client and hired freelancers associated strictly with your actively assigned project.
                </p>
              </div>
              {assignedProjects.length > 0 && (
                <div className="flex items-center gap-2">
                  <select
                    value={workspaceProjectId || ''}
                    onChange={(e) => setWorkspaceProjectId(Number(e.target.value))}
                    className="px-3.5 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white text-slate-800 focus:outline-none focus:border-blue-500"
                  >
                    {assignedProjects.map((p) => (
                      <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                  </select>
                  <button
                    onClick={() => loadProjectTeam(workspaceProjectId)}
                    className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
                    title="Refresh Team"
                  >
                    <RefreshCw className={`w-4 h-4 ${teamLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              )}
            </div>

            {assignedProjects.length === 0 ? (
              <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center space-y-2">
                <Users className="w-10 h-10 text-slate-400 mx-auto" />
                <p className="text-sm font-extrabold text-slate-800">No assigned projects</p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Team member directories become visible once an Administrator assigns a project to your account.
                </p>
              </div>
            ) : teamLoading ? (
              <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center text-xs font-semibold text-slate-500">
                Loading team members...
              </div>
            ) : teamError ? (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center justify-between">
                <span>{teamError}</span>
                <button
                  onClick={() => loadProjectTeam(workspaceProjectId)}
                  className="px-3 py-1.5 bg-rose-600 text-white rounded-xl text-xs font-extrabold cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Client Card */}
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
                  <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider text-[11px] text-slate-500">
                    Project Client
                  </h3>
                  {projectTeam.client ? (
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
                      <div className="flex items-start gap-3.5">
                        <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-black text-sm shrink-0">
                          {getInitials(projectTeam.client.name)}
                        </div>
                        <div className="space-y-1 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-extrabold text-slate-900">{projectTeam.client.name}</p>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-50 text-blue-700 border border-blue-200">
                              Client
                            </span>
                            {projectTeam.client.verified && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700">
                                Verified
                              </span>
                            )}
                          </div>
                          <p className="text-slate-500 font-semibold">
                            @{projectTeam.client.user_id} • {projectTeam.client.email}
                          </p>
                          {(projectTeam.client.company || projectTeam.client.phone) && (
                            <p className="text-slate-600 font-medium flex flex-wrap gap-3 pt-0.5">
                              {projectTeam.client.company && (
                                <span className="inline-flex items-center gap-1">
                                  <Building2 className="w-3.5 h-3.5 text-slate-400" />
                                  <span>{projectTeam.client.company}</span>
                                </span>
                              )}
                              {projectTeam.client.phone && (
                                <span className="inline-flex items-center gap-1">
                                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                                  <span>{projectTeam.client.phone}</span>
                                </span>
                              )}
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() => handleJumpToWorkspaceTab({ id: workspaceProjectId }, 'messages', projectTeam.client.id)}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-extrabold inline-flex items-center space-x-1.5 cursor-pointer shrink-0 self-start md:self-auto"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Message Client</span>
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">Client details unavailable.</p>
                  )}
                </div>

                {/* Hired Freelancers */}
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      Hired Freelancers ({projectTeam.freelancers.length})
                    </h3>
                  </div>
                  {projectTeam.freelancers.length === 0 ? (
                    <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-1.5">
                      <Briefcase className="w-7 h-7 text-slate-400 mx-auto" />
                      <p className="text-xs font-extrabold text-slate-700">No freelancers hired for this project yet</p>
                      <p className="text-xs text-slate-500">
                        Hired freelancers and their contract statuses will appear here once the client accepts a proposal or activates a contract.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {projectTeam.freelancers.map((fl, idx) => (
                        <div
                          key={fl.id || `${fl.user_id}_${idx}`}
                          className="p-5 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-black text-xs shrink-0">
                                {getInitials(fl.name)}
                              </div>
                              <div>
                                <p className="text-sm font-extrabold text-slate-900">{fl.name}</p>
                                <p className="text-[11px] font-semibold text-slate-500">
                                  @{fl.user_id} • {fl.title || 'Freelancer'}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold shrink-0 ${
                                fl.contract_status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : fl.contract_status === 'Completed'
                                  ? 'bg-blue-50 text-blue-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              Contract: {fl.contract_status}
                            </span>
                          </div>

                          {fl.headline && <p className="text-xs text-slate-600">{fl.headline}</p>}

                          <div className="flex flex-wrap gap-3 text-[11px] font-semibold text-slate-600">
                            <span>Contract ID: {fl.contract_id}</span>
                            {fl.agreed_amount && <span>Amount: {fl.agreed_amount}</span>}
                            {fl.rating > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-amber-600">
                                <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                                <span>{fl.rating.toFixed(1)}</span>
                              </span>
                            )}
                          </div>

                          {Array.isArray(fl.skills) && fl.skills.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {fl.skills.slice(0, 6).map((sk, sIdx) => (
                                <span
                                  key={`${fl.user_id}_sk_${sIdx}`}
                                  className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-700"
                                >
                                  {sk}
                                </span>
                              ))}
                            </div>
                          )}

                          {fl.id && (
                            <div className="flex justify-end pt-1">
                              <button
                                onClick={() => handleJumpToWorkspaceTab({ id: workspaceProjectId }, 'messages', fl.id)}
                                className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-extrabold inline-flex items-center space-x-1.5 cursor-pointer"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                <span>Message Freelancer</span>
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* PROJECT ACTIVITIES TAB */}
        {activeTab === 'activities' && (
          <div className="p-4 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="editorial-page-title text-slate-900">Project Activities &amp; Updates</h2>
                <p className="text-xs text-slate-500 font-medium mt-1">
                  Read-only live timeline of project status, team contracts, milestones, tasks, and notifications.
                </p>
              </div>
              {assignedProjects.length > 0 && (
                <div className="flex items-center gap-2">
                  <select
                    value={workspaceProjectId || ''}
                    onChange={(e) => setWorkspaceProjectId(Number(e.target.value))}
                    className="px-3.5 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white text-slate-800 focus:outline-none focus:border-blue-500"
                  >
                    {assignedProjects.map((p) => (
                      <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                  </select>
                  <button
                    onClick={() => loadProjectActivities(workspaceProjectId)}
                    className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
                    title="Refresh Activities"
                  >
                    <RefreshCw className={`w-4 h-4 ${activitiesLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              )}
            </div>

            {assignedProjects.length === 0 ? (
              <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center space-y-2">
                <Activity className="w-10 h-10 text-slate-400 mx-auto" />
                <p className="text-sm font-extrabold text-slate-800">No assigned projects</p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Project activity feeds unlock once an approved project is assigned to you.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="bg-white p-4 rounded-2xl border border-slate-200">
                    <p className="text-[11px] font-extrabold uppercase text-slate-500">Total Updates</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">{activitySummary.total_activities}</p>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-slate-200">
                    <p className="text-[11px] font-extrabold uppercase text-slate-500">Contracts</p>
                    <p className="text-2xl font-black text-indigo-600 mt-1">{activitySummary.contracts_count}</p>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-slate-200">
                    <p className="text-[11px] font-extrabold uppercase text-slate-500">Milestones</p>
                    <p className="text-2xl font-black text-amber-600 mt-1">{activitySummary.milestones_count}</p>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-slate-200">
                    <p className="text-[11px] font-extrabold uppercase text-slate-500">Tasks</p>
                    <p className="text-2xl font-black text-emerald-600 mt-1">{activitySummary.tasks_count}</p>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-slate-200">
                    <p className="text-[11px] font-extrabold uppercase text-slate-500">Alerts</p>
                    <p className="text-2xl font-black text-blue-600 mt-1">{activitySummary.notifications_count}</p>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center gap-2">
                  {[
                    { id: 'all', label: 'All Updates' },
                    { id: 'project', label: 'Project' },
                    { id: 'team', label: 'Team & Contracts' },
                    { id: 'milestone', label: 'Milestones' },
                    { id: 'task', label: 'Tasks' },
                    { id: 'notification', label: 'Notifications' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setActivityCategoryFilter(f.id)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                        activityCategoryFilter === f.id
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs">
                  {activitiesLoading ? (
                    <div className="py-10 text-center text-xs font-semibold text-slate-500">
                      Loading project activity timeline...
                    </div>
                  ) : activitiesError ? (
                    <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                      {activitiesError}
                    </div>
                  ) : (() => {
                    const filteredActs = projectActivities.filter((a) =>
                      activityCategoryFilter === 'all' ? true : a.category === activityCategoryFilter
                    );
                    if (filteredActs.length === 0) {
                      return (
                        <div className="py-10 text-center text-xs font-semibold text-slate-500">
                          No activity records found for this filter.
                        </div>
                      );
                    }
                    return (
                      <div className="space-y-3">
                        {filteredActs.map((act) => (
                          <div
                            key={act.id}
                            className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-blue-50 text-blue-700">
                                  {act.category}
                                </span>
                                <span className="font-extrabold text-slate-900">{act.title}</span>
                                {act.status_badge && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200/80 text-slate-700">
                                    {act.status_badge}
                                  </span>
                                )}
                              </div>
                              <p className="text-slate-600">{act.description}</p>
                            </div>
                            <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                              {act.timestamp_display}
                            </span>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              </>
            )}
          </div>
        )}

        {/* PROJECT COMMUNICATION TAB */}
        {activeTab === 'messages' && (
          <div className="p-4 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="editorial-page-title text-slate-900">Project Team Communication</h2>
                <p className="text-xs text-slate-500 font-medium mt-1">
                  Project-isolated messaging with the Client and hired Freelancers of your assigned project.
                </p>
              </div>
              {assignedProjects.length > 0 && (
                <div className="flex items-center gap-2">
                  <select
                    value={workspaceProjectId || ''}
                    onChange={(e) => {
                      setWorkspaceProjectId(Number(e.target.value));
                      setSelectedRecipientId(null);
                    }}
                    className="px-3.5 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white text-slate-800 focus:outline-none focus:border-blue-500"
                  >
                    {assignedProjects.map((p) => (
                      <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                  </select>
                  <button
                    onClick={() => loadProjectMessages(workspaceProjectId, selectedRecipientId)}
                    className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
                    title="Refresh Messages"
                  >
                    <RefreshCw className={`w-4 h-4 ${messagesLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              )}
            </div>

            {assignedProjects.length === 0 ? (
              <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center space-y-2">
                <MessageSquare className="w-10 h-10 text-slate-400 mx-auto" />
                <p className="text-sm font-extrabold text-slate-800">No assigned projects</p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Project-scoped chat channels appear once you are assigned to an approved project.
                </p>
              </div>
            ) : (
              <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[480px]">
                {/* Left Pane: Team Recipients */}
                <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 p-4 space-y-3 bg-slate-50/50">
                  <div className="flex items-center justify-between px-1">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      Project Team ({chatRecipients.length})
                    </p>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400">
                      <Lock className="w-3 h-3" />
                      <span>Project Scoped</span>
                    </span>
                  </div>

                  {messagesLoading && chatRecipients.length === 0 ? (
                    <p className="text-xs text-slate-500 px-2 py-4">Loading team members...</p>
                  ) : chatRecipients.length === 0 ? (
                    <p className="text-xs text-slate-500 px-2 py-4">No project team members found.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {chatRecipients.map((recip) => {
                        const isSelected = String(selectedRecipientId) === String(recip.id);
                        return (
                          <button
                            key={recip.id}
                            type="button"
                            onClick={() => handleSelectChatRecipient(recip)}
                            className={`w-full text-left p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                              isSelected
                                ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                : 'bg-white text-slate-800 border-slate-200 hover:border-blue-300'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="text-xs font-extrabold truncate">{recip.name}</p>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                                    isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {recip.role}
                                </span>
                              </div>
                              <p className={`text-[11px] truncate ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>
                                {recip.subtitle}
                              </p>
                            </div>
                            {recip.unread_count > 0 && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white shrink-0">
                                {recip.unread_count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Right Pane: Active Project Thread */}
                <div className="lg:col-span-8 flex flex-col justify-between min-h-[420px]">
                  {messagesError ? (
                    <div className="p-6 text-xs text-rose-700 font-bold">{messagesError}</div>
                  ) : !selectedRecipientId ? (
                    <div className="p-10 text-center text-xs text-slate-500 my-auto">
                      Select a project team member on the left to view and send messages for this project.
                    </div>
                  ) : (
                    <>
                      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-white">
                        {(() => {
                          const activeRecip = chatRecipients.find((r) => String(r.id) === String(selectedRecipientId));
                          const activeProjObj = assignedProjects.find((p) => String(p.id) === String(workspaceProjectId));
                          return (
                            <div>
                              <p className="text-sm font-extrabold text-slate-900">
                                {activeRecip?.name || 'Team Member'}{' '}
                                <span className="text-xs font-bold text-blue-600">({activeRecip?.role || 'Member'})</span>
                              </p>
                              <p className="text-[11px] text-slate-500 font-semibold">
                                Project Channel: {activeProjObj?.title || `#${workspaceProjectId}`}
                              </p>
                            </div>
                          );
                        })()}
                      </div>

                      <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[340px] bg-slate-50/40">
                        {messagesLoading ? (
                          <p className="text-xs text-slate-500 text-center py-6">Loading conversation...</p>
                        ) : projectMessages.length === 0 ? (
                          <div className="text-center py-10 space-y-1">
                            <p className="text-xs font-bold text-slate-700">No messages in this project channel yet</p>
                            <p className="text-[11px] text-slate-500">
                              Send the first coordination update below. Messages stay strictly scoped to this project.
                            </p>
                          </div>
                        ) : (
                          projectMessages.map((msg) => (
                            <div
                              key={msg.id}
                              className={`flex flex-col ${msg.is_mine ? 'items-end' : 'items-start'}`}
                            >
                              <div
                                className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-xs space-y-1 ${
                                  msg.is_mine
                                    ? 'bg-blue-600 text-white rounded-br-sm'
                                    : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                                }`}
                              >
                                <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                              </div>
                              <span className="text-[10px] font-semibold text-slate-400 mt-1 px-1">
                                {msg.is_mine ? 'You' : msg.sender_name} • {msg.timestamp_display}
                              </span>
                            </div>
                          ))
                        )}
                        <div ref={chatEndRef} />
                      </div>

                      <form onSubmit={handleSendProjectMessage} className="p-4 border-t border-slate-200 bg-white flex items-center gap-2.5">
                        <input
                          type="text"
                          value={messageInput}
                          onChange={(e) => setMessageInput(e.target.value)}
                          placeholder="Write a project update or question..."
                          className="flex-1 px-4 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-blue-500"
                        />
                        <button
                          type="submit"
                          disabled={sendingMessage || !messageInput.trim()}
                          className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-extrabold inline-flex items-center space-x-1.5 cursor-pointer disabled:opacity-60 shrink-0"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{sendingMessage ? 'Sending...' : 'Send'}</span>
                        </button>
                      </form>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SPRINTS & TASK BOARD TAB (PHASE 2 - STAGE 4) */}
        {activeTab === 'sprints_tasks' && (
          <div className="p-4 sm:p-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="editorial-page-title text-slate-900">Sprints &amp; Task Board</h2>
                <p className="text-xs text-slate-500 font-medium mt-1">
                  Plan sprints, coordinate contracted freelancer tasks, track Kanban progress, and monitor blockers. Task completion never triggers payment releases.
                </p>
              </div>
              {assignedProjects.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={workspaceProjectId || ''}
                    onChange={(e) => {
                      setWorkspaceProjectId(Number(e.target.value));
                      setTaskSprintFilter('all');
                      setTaskFreelancerFilter('all');
                    }}
                    className="px-3.5 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white text-slate-800 focus:outline-none focus:border-blue-500"
                  >
                    {assignedProjects.map((p) => (
                      <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                  </select>
                  <button
                    onClick={() => loadProjectSprintsAndTasks(workspaceProjectId)}
                    className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
                    title="Refresh Board"
                  >
                    <RefreshCw className={`w-4 h-4 ${sprintsLoading || tasksLoading ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    onClick={openCreateSprintModal}
                    className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-extrabold inline-flex items-center space-x-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Sprint</span>
                  </button>
                  <button
                    onClick={() => openCreateTaskModal()}
                    disabled={projectSprints.length === 0}
                    className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-extrabold inline-flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span>Create Task</span>
                  </button>
                </div>
              )}
            </div>

            {assignedProjects.length === 0 ? (
              <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center space-y-2">
                <Layers className="w-10 h-10 text-slate-400 mx-auto" />
                <p className="text-sm font-extrabold text-slate-800">No assigned projects</p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Sprint planning and task boards become active once an Administrator assigns an approved project to your account.
                </p>
              </div>
            ) : (
              <>
                {/* Sprint Overview & Task Overview KPIs */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                  <div className="xl:col-span-5 bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-3">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Sprint Overview</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                      <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
                        <p className="text-xl font-black text-slate-900">{sprintOverview.total}</p>
                        <p className="text-[11px] font-bold text-slate-500">Total</p>
                      </div>
                      <div className="p-3 rounded-2xl bg-amber-50/60 border border-amber-200/70">
                        <p className="text-xl font-black text-amber-700">{sprintOverview.planned}</p>
                        <p className="text-[11px] font-bold text-amber-700">Planned</p>
                      </div>
                      <div className="p-3 rounded-2xl bg-blue-50/60 border border-blue-200/70">
                        <p className="text-xl font-black text-blue-700">{sprintOverview.active}</p>
                        <p className="text-[11px] font-bold text-blue-700">Active</p>
                      </div>
                      <div className="p-3 rounded-2xl bg-emerald-50/60 border border-emerald-200/70">
                        <p className="text-xl font-black text-emerald-700">{sprintOverview.completed}</p>
                        <p className="text-[11px] font-bold text-emerald-700">Completed</p>
                      </div>
                    </div>
                  </div>

                  <div className="xl:col-span-7 bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-3">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Task Overview</p>
                    <div className="grid grid-cols-3 sm:grid-cols-7 gap-2 text-center">
                      {[
                        { label: 'Total', val: taskOverview.total, cls: 'bg-slate-50 text-slate-900 border-slate-200/70' },
                        { label: 'To Do', val: taskOverview.todo, cls: 'bg-slate-50 text-slate-700 border-slate-200/70' },
                        { label: 'In Prog.', val: taskOverview.in_progress, cls: 'bg-blue-50/60 text-blue-700 border-blue-200/70' },
                        { label: 'Review', val: taskOverview.under_review, cls: 'bg-indigo-50/60 text-indigo-700 border-indigo-200/70' },
                        { label: 'Blocked', val: taskOverview.blocked, cls: 'bg-rose-50/60 text-rose-700 border-rose-200/70' },
                        { label: 'Done', val: taskOverview.done, cls: 'bg-emerald-50/60 text-emerald-700 border-emerald-200/70' },
                        { label: 'Overdue', val: taskOverview.overdue, cls: 'bg-amber-50/80 text-amber-800 border-amber-200/70' },
                      ].map((item) => (
                        <div key={item.label} className={`p-2.5 rounded-2xl border ${item.cls}`}>
                          <p className="text-lg font-black">{item.val}</p>
                          <p className="text-[10px] font-bold uppercase">{item.label}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Sprints Section */}
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">Project Sprints</h3>
                      <p className="text-xs text-slate-500">Click any sprint to filter the Kanban board below or edit its timeline and status.</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {['all', 'Planned', 'Active', 'Completed', 'Cancelled'].map((st) => (
                        <button
                          key={st}
                          onClick={() => setSprintStatusFilter(st)}
                          className={`px-3 py-1 rounded-xl text-xs font-extrabold cursor-pointer ${
                            sprintStatusFilter === st ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {st === 'all' ? 'All' : st}
                        </button>
                      ))}
                    </div>
                  </div>

                  {sprintsError ? (
                    <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                      {sprintsError}
                    </div>
                  ) : sprintsLoading && projectSprints.length === 0 ? (
                    <p className="text-xs text-slate-500 py-6 text-center">Loading sprints...</p>
                  ) : (() => {
                    const visibleSprints = projectSprints.filter((s) =>
                      sprintStatusFilter === 'all' ? true : s.status === sprintStatusFilter
                    );
                    if (visibleSprints.length === 0) {
                      return (
                        <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-2">
                          <p className="text-xs font-extrabold text-slate-700">No sprints found</p>
                          <p className="text-xs text-slate-500">Click &ldquo;Create Sprint&rdquo; to schedule your first sprint for this project.</p>
                        </div>
                      );
                    }
                    return (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {visibleSprints.map((sp) => (
                          <div
                            key={sp.id}
                            className={`p-4 rounded-2xl border transition-all space-y-3 ${
                              String(taskSprintFilter) === String(sp.id)
                                ? 'border-blue-500 bg-blue-50/30'
                                : 'border-slate-200 bg-slate-50/40'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                    sp.status === 'Active'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : sp.status === 'Planned'
                                      ? 'bg-amber-50 text-amber-700'
                                      : sp.status === 'Completed'
                                      ? 'bg-blue-50 text-blue-700'
                                      : 'bg-slate-200 text-slate-600'
                                  }`}
                                >
                                  {sp.status}
                                </span>
                                <h4 className="text-sm font-extrabold text-slate-900 mt-1">{sp.name}</h4>
                              </div>
                              <button
                                onClick={() => openEditSprintModal(sp)}
                                className="p-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                                title="Edit Sprint"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            {sp.objective && <p className="text-xs text-slate-600 line-clamp-2">{sp.objective}</p>}
                            <p className="text-[11px] font-semibold text-slate-500">
                              {sp.start_date} &rarr; {sp.end_date}
                            </p>
                            <div className="space-y-1">
                              <div className="flex justify-between text-[11px] font-bold">
                                <span className="text-slate-500">
                                  Completion ({sp.task_counts?.done ?? 0}/{sp.task_counts?.total ?? 0} tasks)
                                </span>
                                <span className="text-slate-900">{sp.completion_percentage ?? 0}%</span>
                              </div>
                              <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-indigo-600 rounded-full transition-all"
                                  style={{ width: `${sp.completion_percentage ?? 0}%` }}
                                />
                              </div>
                            </div>
                            <div className="flex justify-between items-center pt-1">
                              <button
                                onClick={() =>
                                  setTaskSprintFilter((prev) => (String(prev) === String(sp.id) ? 'all' : String(sp.id)))
                                }
                                className="text-[11px] font-extrabold text-blue-600 hover:underline cursor-pointer"
                              >
                                {String(taskSprintFilter) === String(sp.id) ? 'Show All Sprints' : 'Filter Board'}
                              </button>
                              <button
                                onClick={() => openCreateTaskModal(String(sp.id))}
                                className="text-[11px] font-extrabold text-indigo-600 hover:underline cursor-pointer"
                              >
                                + Add Task
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>

                {/* Task Search & Filters */}
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-3">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={taskSearchQuery}
                      onChange={(e) => setTaskSearchQuery(e.target.value)}
                      placeholder="Search tasks by title or description..."
                      className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <select
                    value={taskSprintFilter}
                    onChange={(e) => setTaskSprintFilter(e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white"
                  >
                    <option value="all">All Sprints</option>
                    {projectSprints.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  <select
                    value={taskFreelancerFilter}
                    onChange={(e) => setTaskFreelancerFilter(e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white"
                  >
                    <option value="all">All Freelancers</option>
                    <option value="unassigned">Unassigned</option>
                    {assignableFreelancers.filter((f) => f.id).map((f) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                  <select
                    value={taskPriorityFilter}
                    onChange={(e) => setTaskPriorityFilter(e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white"
                  >
                    <option value="all">All Priorities</option>
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                  <select
                    value={taskStatusFilter}
                    onChange={(e) => setTaskStatusFilter(e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white"
                  >
                    <option value="all">All Statuses</option>
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Under Review">Under Review</option>
                    <option value="Blocked">Blocked</option>
                    <option value="Done">Done</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={taskOverdueOnly}
                      onChange={(e) => setTaskOverdueOnly(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>Overdue Only</span>
                  </label>
                </div>

                {/* Kanban-Style Task Board */}
                {tasksError ? (
                  <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                    {tasksError}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
                    {['To Do', 'In Progress', 'Under Review', 'Blocked', 'Done'].map((col) => {
                      const colTasks = Array.isArray(taskBoard[col]) ? taskBoard[col] : [];
                      return (
                        <div key={col} className="bg-white rounded-3xl border border-slate-200 p-4 flex flex-col space-y-3 min-h-[300px]">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                            <h4 className="text-xs font-black uppercase tracking-wider text-slate-700">{col}</h4>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                                col === 'Blocked'
                                  ? 'bg-rose-100 text-rose-700'
                                  : col === 'Done'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {colTasks.length}
                            </span>
                          </div>

                          {tasksLoading && scrumTasks.length === 0 ? (
                            <p className="text-xs text-slate-400 text-center py-6">Loading...</p>
                          ) : colTasks.length === 0 ? (
                            <p className="text-[11px] text-slate-400 text-center py-6 font-medium">No tasks in {col}</p>
                          ) : (
                            <div className="space-y-3">
                              {colTasks.map((t) => (
                                <div
                                  key={t.id}
                                  className={`p-3.5 rounded-2xl border space-y-2.5 bg-slate-50/50 ${
                                    t.status === 'Blocked' || t.is_overdue ? 'border-rose-300' : 'border-slate-200'
                                  }`}
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-1">
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                        t.priority === 'Critical'
                                          ? 'bg-rose-600 text-white'
                                          : t.priority === 'High'
                                          ? 'bg-amber-100 text-amber-800'
                                          : t.priority === 'Medium'
                                          ? 'bg-blue-50 text-blue-700'
                                          : 'bg-slate-200 text-slate-700'
                                      }`}
                                    >
                                      {t.priority}
                                    </span>
                                    {t.is_overdue && (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-700">
                                        Overdue
                                      </span>
                                    )}
                                  </div>

                                  <p className="text-xs font-extrabold text-slate-900 leading-snug">{t.title}</p>
                                  <p className="text-[11px] text-indigo-600 font-bold">{t.sprint_name}</p>

                                  {t.status === 'Blocked' && t.blocker_description && (
                                    <p className="text-[11px] text-rose-700 bg-rose-50 p-2 rounded-xl border border-rose-200">
                                      Blocker: {t.blocker_description}
                                    </p>
                                  )}

                                  <div className="text-[11px] text-slate-500 font-semibold space-y-0.5">
                                    <p>Assignee: {t.assigned_freelancer_name}</p>
                                    {t.due_date && <p>Due: {t.due_date}</p>}
                                  </div>

                                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70">
                                    <select
                                      value={t.status}
                                      onChange={(e) => handleQuickTaskStatusChange(t.id, e.target.value)}
                                      className="text-[11px] font-bold bg-white border border-slate-200 rounded-lg px-2 py-1"
                                    >
                                      {['To Do', 'In Progress', 'Under Review', 'Blocked', 'Done'].map((st) => (
                                        <option key={st} value={st}>{st}</option>
                                      ))}
                                    </select>
                                    <button
                                      onClick={() => openEditTaskModal(t)}
                                      className="text-[11px] font-extrabold text-blue-600 hover:underline cursor-pointer"
                                    >
                                      Edit
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* MEETINGS TAB (PHASE 2 - STAGE 5) */}
        {activeTab === 'meetings' && (
          <MeetingsWorkspace
            role="scrum_master"
            userSession={userSession}
            assignedProjects={assignedProjects}
            workspaceProjectId={workspaceProjectId}
            onSelectProjectId={(pid) => setWorkspaceProjectId(pid)}
            onToast={setToast}
            onRefreshParent={loadDashboardData}
          />
        )}

        {/* REPORTS & PROGRESS ANALYTICS TAB (PHASE 2 - STAGE 6) */}
        {activeTab === 'reports' && (
          <ReportsAnalyticsWorkspace
            userSession={userSession}
            assignedProjects={assignedProjects}
            workspaceProjectId={workspaceProjectId}
            onSelectProjectId={(pid) => setWorkspaceProjectId(pid)}
            onToast={setToast}
          />
        )}

        {/* NOTIFICATIONS TAB */}
        {activeTab === 'notifications' && (
          <div className="p-4 sm:p-8">
            <NotificationCenter userSession={userSession} onNavigateTab={setActiveTab} />
          </div>
        )}

        {/* PROFILE TAB */}
        {activeTab === 'profile' && (
          <div className="p-4 sm:p-8 space-y-6 max-w-4xl">
            <h2 className="editorial-page-title text-slate-900">Scrum Master Profile</h2>
            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xs space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 border-b border-slate-100 pb-6">
                <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white flex items-center justify-center text-xl font-black shrink-0">
                  {getInitials(displayName)}
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900">{displayName}</h3>
                  <p className="text-xs font-bold text-blue-600">Scrum Master • @{account?.user_id || currentUserId}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1">
                  <span className="text-slate-500 font-bold flex items-center space-x-1.5">
                    <Mail className="w-3.5 h-3.5" />
                    <span>Work Email</span>
                  </span>
                  <p className="font-extrabold text-slate-900">{account?.email || userSession?.email || '—'}</p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1">
                  <span className="text-slate-500 font-bold flex items-center space-x-1.5">
                    <Phone className="w-3.5 h-3.5" />
                    <span>Phone</span>
                  </span>
                  <p className="font-extrabold text-slate-900">{account?.phone || 'Not provided'}</p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1">
                  <span className="text-slate-500 font-bold flex items-center space-x-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Joined</span>
                  </span>
                  <p className="font-extrabold text-slate-900">{account?.joined || 'Recently'}</p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1">
                  <span className="text-slate-500 font-bold flex items-center space-x-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Account Status</span>
                  </span>
                  <p className="font-extrabold text-emerald-600">{account?.status || 'Active'}</p>
                </div>
              </div>

              {account?.bio && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1 text-xs">
                  <span className="text-slate-500 font-bold">Role Notes</span>
                  <p className="text-slate-700 font-medium leading-relaxed">{account.bio}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* MODAL: ASSIGNED PROJECT DETAIL (READ-ONLY) */}
        {selectedProject && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="p-6 sm:p-8 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border bg-white border-slate-200 text-slate-900 shadow-2xl space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-blue-50 text-blue-700">
                      {selectedProject.category || 'Project'}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-50 text-emerald-700">
                      {selectedProject.status}
                    </span>
                  </div>
                  <h3 className="editorial-modal-title">{selectedProject.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedProject(null)}
                  className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {projectDetailLoading && (
                <p className="text-xs font-semibold text-blue-600">Refreshing project details from server...</p>
              )}

              <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
                {[
                  { id: 'overview', label: 'Project Overview' },
                  { id: 'team', label: `Team (${selectedProjectDetail?.team?.freelancers?.length ? selectedProjectDetail.team.freelancers.length + 1 : (selectedProject.team_count ?? 1)})` },
                  { id: 'activity', label: `Activity (${selectedProjectDetail?.activities?.length ?? 0})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setProjectDetailTab(t.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                      projectDetailTab === t.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {projectDetailTab === 'overview' && (
                <>
                  <div className="space-y-2 text-xs">
                    <p className="font-extrabold text-slate-700 uppercase text-[11px]">Project Description</p>
                    <p className="text-slate-600 leading-relaxed bg-slate-50 p-4 rounded-2xl border border-slate-200/70">
                      {selectedProject.description || 'No description provided.'}
                    </p>
                  </div>

                  {Array.isArray(selectedProject.skills) && selectedProject.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedProject.skills.map((sk, idx) => (
                        <span key={`modal_sk_${idx}`} className="px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-700">
                          {sk}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
                      <p className="text-[11px] font-bold text-slate-500">Client</p>
                      <p className="font-extrabold text-slate-900 mt-0.5">
                        {selectedProject.client?.name || selectedProject.client_name}
                      </p>
                      {(selectedProject.client?.email || selectedProject.client_email) && (
                        <p className="text-[11px] text-slate-500">
                          {selectedProject.client?.email || selectedProject.client_email}
                        </p>
                      )}
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
                      <p className="text-[11px] font-bold text-slate-500">Budget &amp; Duration</p>
                      <p className="font-extrabold text-slate-900 mt-0.5">{selectedProject.budget || 'Negotiable'}</p>
                      <p className="text-[11px] text-slate-500">{selectedProject.duration || 'Flexible timeline'}</p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
                      <p className="text-[11px] font-bold text-slate-500">Assignment Date</p>
                      <p className="font-extrabold text-slate-900 mt-0.5">
                        {selectedProject.assigned_at_display || 'Recently'}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
                      <p className="text-[11px] font-bold text-slate-500">Project Progress</p>
                      <p className="font-extrabold text-slate-900 mt-0.5">{selectedProject.progress ?? 0}%</p>
                    </div>
                  </div>
                </>
              )}

              {projectDetailTab === 'team' && (
                <div className="space-y-3 text-xs">
                  {selectedProjectDetail?.team?.client && (
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-extrabold text-slate-900">{selectedProjectDetail.team.client.name} (Client)</p>
                        <p className="text-[11px] text-slate-500">{selectedProjectDetail.team.client.email}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleJumpToWorkspaceTab(selectedProject, 'messages', selectedProjectDetail.team.client.id)}
                        className="px-3 py-1.5 rounded-xl bg-blue-600 text-white font-extrabold cursor-pointer"
                      >
                        Message
                      </button>
                    </div>
                  )}
                  {(selectedProjectDetail?.team?.freelancers || []).length === 0 ? (
                    <p className="text-slate-500 py-4 text-center">No freelancers hired on this project yet.</p>
                  ) : (
                    selectedProjectDetail.team.freelancers.map((fl, i) => (
                      <div key={fl.id || i} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-extrabold text-slate-900">{fl.name} ({fl.contract_status})</p>
                          <p className="text-[11px] text-slate-500">{fl.title || 'Freelancer'} • {fl.contract_id}</p>
                        </div>
                        {fl.id && (
                          <button
                            type="button"
                            onClick={() => handleJumpToWorkspaceTab(selectedProject, 'messages', fl.id)}
                            className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-extrabold cursor-pointer"
                          >
                            Message
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {projectDetailTab === 'activity' && (
                <div className="space-y-2.5 max-h-64 overflow-y-auto text-xs">
                  {(selectedProjectDetail?.activities || []).length === 0 ? (
                    <p className="text-slate-500 py-4 text-center">No activity events recorded yet.</p>
                  ) : (
                    selectedProjectDetail.activities.map((act) => (
                      <div key={act.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-2">
                        <div>
                          <p className="font-extrabold text-slate-900">{act.title}</p>
                          <p className="text-slate-600">{act.description}</p>
                        </div>
                        <span className="text-[10px] text-slate-400 font-semibold shrink-0">{act.timestamp_display}</span>
                      </div>
                    ))
                  )}
                </div>
              )}

              <div className="flex flex-wrap justify-between items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleJumpToWorkspaceTab(selectedProject, 'messages')}
                  className="px-4 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Open Project Chat</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedProject(null)}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-extrabold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: CREATE / EDIT SPRINT */}
        {showSprintModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="p-6 sm:p-7 rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto border bg-white border-slate-200 text-slate-900 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="editorial-modal-title">{editingSprint ? 'Edit Sprint' : 'Create Sprint'}</h3>
                <button
                  type="button"
                  onClick={() => setShowSprintModal(false)}
                  className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSaveSprint} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Sprint Name *</label>
                  <input
                    type="text"
                    required
                    value={sprintForm.name}
                    onChange={(e) => setSprintForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Sprint 1 – Core APIs"
                    className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Sprint Objective</label>
                  <textarea
                    rows={3}
                    value={sprintForm.objective}
                    onChange={(e) => setSprintForm((p) => ({ ...p, objective: e.target.value }))}
                    placeholder="Describe sprint goals and deliverables..."
                    className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Start Date *</label>
                    <input
                      type="date"
                      required
                      value={sprintForm.start_date}
                      onChange={(e) => setSprintForm((p) => ({ ...p, start_date: e.target.value }))}
                      className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">End Date *</label>
                    <input
                      type="date"
                      required
                      value={sprintForm.end_date}
                      onChange={(e) => setSprintForm((p) => ({ ...p, end_date: e.target.value }))}
                      className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Sprint Status</label>
                  <select
                    value={sprintForm.status}
                    onChange={(e) => setSprintForm((p) => ({ ...p, status: e.target.value }))}
                    className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold bg-white"
                  >
                    <option value="Planned">Planned</option>
                    <option value="Active">Active</option>
                    <option value="Completed">Completed</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowSprintModal(false)}
                    className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sprintSaving}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    {sprintSaving ? 'Saving...' : editingSprint ? 'Update Sprint' : 'Create Sprint'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: CREATE / EDIT TASK */}
        {showTaskModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="p-6 sm:p-7 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border bg-white border-slate-200 text-slate-900 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="editorial-modal-title">{editingTask ? 'Edit Sprint Task' : 'Create Sprint Task'}</h3>
                <button
                  type="button"
                  onClick={() => setShowTaskModal(false)}
                  className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSaveTask} className="space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Sprint *</label>
                    <select
                      required
                      value={taskForm.sprint_id}
                      onChange={(e) => setTaskForm((p) => ({ ...p, sprint_id: e.target.value }))}
                      className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold bg-white"
                    >
                      <option value="">Select sprint...</option>
                      {projectSprints.map((s) => (
                        <option key={s.id} value={s.id}>{s.name} ({s.status})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Assign Freelancer (Contracted Only)</label>
                    <select
                      value={taskForm.assigned_freelancer_id}
                      onChange={(e) => setTaskForm((p) => ({ ...p, assigned_freelancer_id: e.target.value }))}
                      className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold bg-white"
                    >
                      <option value="">Unassigned</option>
                      {assignableFreelancers.filter((f) => f.id).map((f) => (
                        <option key={f.id} value={f.id}>{f.name} ({f.contract_status})</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Task Title *</label>
                  <input
                    type="text"
                    required
                    value={taskForm.title}
                    onChange={(e) => setTaskForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. Implement JWT token refresh"
                    className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={taskForm.description}
                    onChange={(e) => setTaskForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Detailed acceptance criteria and notes..."
                    className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold"
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Priority</label>
                    <select
                      value={taskForm.priority}
                      onChange={(e) => setTaskForm((p) => ({ ...p, priority: e.target.value }))}
                      className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold bg-white"
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                      <option value="Critical">Critical</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Status</label>
                    <select
                      value={taskForm.status}
                      onChange={(e) => setTaskForm((p) => ({ ...p, status: e.target.value }))}
                      className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold bg-white"
                    >
                      <option value="To Do">To Do</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Under Review">Under Review</option>
                      <option value="Blocked">Blocked</option>
                      <option value="Done">Done</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Start Date</label>
                    <input
                      type="date"
                      value={taskForm.start_date}
                      onChange={(e) => setTaskForm((p) => ({ ...p, start_date: e.target.value }))}
                      className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Due Date</label>
                    <input
                      type="date"
                      value={taskForm.due_date}
                      onChange={(e) => setTaskForm((p) => ({ ...p, due_date: e.target.value }))}
                      className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Blocker Description (if Blocked)</label>
                  <textarea
                    rows={2}
                    value={taskForm.blocker_description}
                    onChange={(e) => setTaskForm((p) => ({ ...p, blocker_description: e.target.value }))}
                    placeholder="Record blocker details or dependency..."
                    className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowTaskModal(false)}
                    className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={taskSaving}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    {taskSaving ? 'Saving...' : editingTask ? 'Update Task' : 'Create Task'}
                  </button>
                </div>
              </form>

              {editingTask && (
                <div className="border-t border-slate-200 pt-4 space-y-3 text-xs">
                  <p className="font-extrabold text-slate-700 uppercase text-[11px]">
                    Progress Updates ({editingTask.updates?.length || 0})
                  </p>
                  <div className="space-y-2 max-h-36 overflow-y-auto">
                    {(editingTask.updates || []).length === 0 ? (
                      <p className="text-slate-400">No comments posted yet.</p>
                    ) : (
                      editingTask.updates.map((u) => (
                        <div key={u.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="flex justify-between text-[11px] font-bold text-slate-500">
                            <span>{u.author_name} ({u.author_role})</span>
                            <span>{u.created_at_display}</span>
                          </div>
                          <p className="text-slate-800 mt-1">{u.comment}</p>
                        </div>
                      ))
                    )}
                  </div>
                  <form onSubmit={handleAddTaskComment} className="flex gap-2">
                    <input
                      type="text"
                      value={taskCommentInput}
                      onChange={(e) => setTaskCommentInput(e.target.value)}
                      placeholder="Add coordination update..."
                      className="flex-1 p-2.5 border border-slate-200 rounded-xl font-semibold"
                    />
                    <button
                      type="submit"
                      disabled={postingTaskComment || !taskCommentInput.trim()}
                      className="px-3.5 py-2 bg-slate-900 text-white rounded-xl font-extrabold cursor-pointer disabled:opacity-60"
                    >
                      Post
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        )}

        {/* MODAL: LOGOUT CONFIRMATION */}
        {showLogoutConfirmModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="p-6 sm:p-8 rounded-3xl max-w-md w-full border bg-white border-slate-200 text-slate-900 shadow-2xl space-y-4">
              <h3 className="editorial-modal-title">Sign Out?</h3>
              <p className="text-xs text-slate-600 font-medium">
                Are you sure you want to sign out of your Scrum Master workspace?
              </p>
              <div className="flex justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirmModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-extrabold cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default ScrumMasterDashboard;
