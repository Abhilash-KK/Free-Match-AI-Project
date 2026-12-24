/* eslint-disable */
/* eslint-disable no-unused-vars, react-hooks/exhaustive-deps, eqeqeq */
import React, { useState, useEffect, useMemo, useRef } from 'react';
import Toast from '../Toast';
import KanbanBoard from '../KanbanBoard';
import NotificationCenter from '../NotificationCenter';
import MessagingCenter from '../MessagingCenter';
import MeetingsWorkspace from '../MeetingsWorkspace';
import FreelancerProfileView from '../FreelancerProfileView';
import FreelancerSettingsView from '../FreelancerSettingsView';
import FreelancerIdentityVerificationView from '../FreelancerIdentityVerificationView';
import ClientReviewsView from '../ClientReviewsView';
import FreelancerEarningsView from '../FreelancerEarningsView';
import { calculateFreelancerFinancials } from '../../utils/freelancerFinancials';
import { fetchNotifications } from '../../utils/notificationService';
import { calculateProjectDeadline } from '../../utils/dateUtils';
import { openDocumentViewer } from '../../utils/documentViewer';
import { formatCurrency } from '../../utils/currencyUtils';
import { 
  Zap, 
  LayoutDashboard, 
  Search, 
  Send, 
  Kanban, 
  MessageCircle, 
  Wallet, 
  UserCircle, 
  Bell, 
  Settings, 
  LogOut, 
  TrendingUp, 
  Briefcase, 
  Star, 
  Image as ImageIcon, 
  FileText, 
  Download, 
  Link as LinkIcon, 
  ArrowRight,
  Clock,
  CheckCircle2,
  Building2,
  Calendar,
  ShieldCheck,
  CheckSquare,
  X,
  Eye,
  MoreVertical,
  Filter,
  FolderKanban,
  XCircle,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  Video
} from 'lucide-react';

const BACKEND_URL = (process.env.REACT_APP_BACKEND_URL || process.env.REACT_APP_API_URL || (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' ? 'https://freematch-ai-backend.onrender.com' : 'http://localhost:8000')).replace(/\/api\/?$/, '');

const FreelancerDashboard = ({ userSession, reviews = [], onSignOut }) => {
  const isDark = false;
  const [activeTab, setActiveTab] = useState('workspace');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false); // 'workspace' | 'jobs' | 'proposals' | 'tasks' | 'earnings' | 'contracts' | 'profile' | 'settings' | 'notifications'
  const [selectedJob, setSelectedJob] = useState(null);
  const [showBidModal, setShowBidModal] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [toast, setToast] = useState(null); // { message, type }

  // Freelancer Contracts State
  const [contractTabFilter, setContractTabFilter] = useState('All');
  const [contractSearchQuery, setContractSearchQuery] = useState('');
  const [selectedContractDetail, setSelectedContractDetail] = useState(null);
  const [freelancerDbContracts, setFreelancerDbContracts] = useState([]);
  const [freelancerFinancials, setFreelancerFinancials] = useState(null);
  const [freelancerDbTasks, setFreelancerDbTasks] = useState([]);
  const [freelancerScrumTasks, setFreelancerScrumTasks] = useState([]);
  const [flScrumTasksLoading, setFlScrumTasksLoading] = useState(false);
  const [flScrumTasksError, setFlScrumTasksError] = useState('');
  const [selectedFlScrumTask, setSelectedFlScrumTask] = useState(null);
  const [flScrumStatusUpdate, setFlScrumStatusUpdate] = useState('To Do');
  const [flScrumBlockerNote, setFlScrumBlockerNote] = useState('');
  const [flScrumComment, setFlScrumComment] = useState('');
  const [flScrumSaving, setFlScrumSaving] = useState(false);
  const [freelancerDbReviews, setFreelancerDbReviews] = useState([]);
  const [messagesCount, setMessagesCount] = useState(0);

  // My Projects & Document Approval Verification State
  const [selectedMyProjectDetail, setSelectedMyProjectDetail] = useState(null);
  const [myProjectsSearchQuery, setMyProjectsSearchQuery] = useState('');
  const [myProjectsFilter, setMyProjectsFilter] = useState('All');
  const [freelancerVerificationInfo, setFreelancerVerificationInfo] = useState({
    verified: false,
    verification_status: 'Pending',
    verification_rejection_reason: '',
    resume_name: ''
  });

  // Dedicated Project Document / PDF Preview Modal State
  const [projectDocPreviewModal, setProjectDocPreviewModal] = useState(null);

  // Proposal Form State
  const [coverLetter, setCoverLetter] = useState('');
  const [bidAmount, setBidAmount] = useState('45000');
  const [deliveryTime, setDeliveryTime] = useState('2 Weeks');
  const [bidMilestoneAllocations, setBidMilestoneAllocations] = useState([]);

  // Initialize proposal milestone allocations when selectedJob changes or bid modal opens
  useEffect(() => {
    if (showBidModal && selectedJob) {
      let rawM = selectedJob.milestones;
      if ((!rawM || rawM.length === 0) && selectedJob.milestones_json) {
        try {
          rawM = typeof selectedJob.milestones_json === 'string' ? JSON.parse(selectedJob.milestones_json) : selectedJob.milestones_json;
        } catch (e) {}
      }
      
      const numBid = Number(String(bidAmount).replace(/[^0-9.]/g, '')) || 0;

      if (Array.isArray(rawM) && rawM.length > 0) {
        const splitVal = numBid > 0 ? Math.floor(numBid / rawM.length) : 0;
        const remainder = numBid - (splitVal * rawM.length);
        const allocs = rawM.map((m, idx) => {
          let origVal = 0;
          if (m.amount) {
            origVal = Number(String(m.amount).replace(/[^0-9.]/g, '')) || 0;
          }
          const defaultAmt = (numBid === 0 && origVal > 0) ? origVal : (idx === rawM.length - 1 ? splitVal + remainder : splitVal);
          return {
            id: idx + 1,
            title: m.title || `Phase ${idx + 1}: Deliverable`,
            amount: String(defaultAmt)
          };
        });
        setBidMilestoneAllocations(allocs);
      } else {
        setBidMilestoneAllocations([{
          id: 1,
          title: `Phase 1: ${selectedJob.title || 'Core'} Deliverables`,
          amount: String(numBid)
        }]);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showBidModal, selectedJob]);

  const handleBidAmountChange = (newVal) => {
    setBidAmount(newVal);
    const numVal = Number(String(newVal).replace(/[^0-9.]/g, '')) || 0;
    if (bidMilestoneAllocations.length > 0 && numVal > 0) {
      const splitVal = Math.floor(numVal / bidMilestoneAllocations.length);
      const remainder = numVal - (splitVal * bidMilestoneAllocations.length);
      setBidMilestoneAllocations(prev => prev.map((m, idx) => ({
        ...m,
        amount: String(idx === prev.length - 1 ? splitVal + remainder : splitVal)
      })));
    }
  };

  const handleMilestoneAllocationChange = (index, val) => {
    setBidMilestoneAllocations(prev => prev.map((item, idx) => idx === index ? { ...item, amount: val } : item));
  };

  const totalAllocatedSum = useMemo(() => {
    return bidMilestoneAllocations.reduce((acc, m) => acc + (Number(String(m.amount).replace(/[^0-9.]/g, '')) || 0), 0);
  }, [bidMilestoneAllocations]);

  const targetBidNum = useMemo(() => {
    return Number(String(bidAmount).replace(/[^0-9.]/g, '')) || 0;
  }, [bidAmount]);

  const isMilestoneAllocationValid = useMemo(() => {
    if (bidMilestoneAllocations.length === 0) return true;
    return totalAllocatedSum === targetBidNum && targetBidNum > 0;
  }, [bidMilestoneAllocations, totalAllocatedSum, targetBidNum]);

  // Submitted Proposals List (Synced with Client Inbox)
  const [proposals, setProposals] = useState(() => {
    const saved = localStorage.getItem('freematch_shared_proposals');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  // Sync Available Jobs & Submitted Proposals with LocalStorage & Django API
  const [jobs, setJobs] = useState(() => {
    const saved = localStorage.getItem('freematch_shared_projects');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const activeProjects = parsed.filter(p => {
            const st = (p.status || '').toLowerCase().trim();
            const appSt = (p.approval_status || p.approvalStatus || 'Approved').toLowerCase().trim();
            const isApproved = appSt === 'approved';
            const isClosedOrDone = st === 'closed' || st === 'cancelled' || st === 'completed' || st === 'in progress';
            const isAssigned = Boolean(p.hiredFreelancer || p.freelancer || p.assigned_freelancer);
            return isApproved && !isClosedOrDone && !isAssigned;
          });
          if (activeProjects.length > 0) {
            const seen = new Set();
            const uniqueJobs = [];
            activeProjects.forEach((p, idx) => {
              const normTitle = (p.title || '').trim().toLowerCase();
              const key = p.id ? String(p.id) : normTitle;
              if (!seen.has(key) && !seen.has(normTitle)) {
                seen.add(key);
                seen.add(normTitle);
                uniqueJobs.push({
                  id: p.id || `job_${idx}`,
                  title: p.title || 'AI Project',
                  client: p.clientName || p.client || 'Enterprise Client',
                  clientId: p.clientId || p.client_id || p.client || 'client',
                  client_id: p.clientId || p.client_id || p.client || 'client',
                  budget: p.budget || '₹4,500',
                  duration: p.duration || '3 Weeks',
                  category: p.category || 'Software Development',
                  status: p.status || 'Open for Bids',
                  description: p.description || 'AI model fine-tuning and API integration.',
                  skills: p.requiredSkills || p.skills || ['Python', 'PyTorch', 'Django'],
                  posted: p.postedDate || p.posted || 'Just now',
                  attachedFile: p.attachedFile || null,
                  abstract: p.abstract || null,
                  milestones: p.milestones || p.milestoneItems || []
                });
              }
            });
            return uniqueJobs;
          }
        }
      } catch (e) {}
    }
    return [];
  });

  const [notifications, setNotifications] = useState([]);
  const unreadNotifCount = notifications.filter(n => !n.is_read).length;

  const currentFlId = (userSession?.username || userSession?.user_id || userSession?.email || '').toLowerCase().trim();
  const currentFlName = userSession?.name || userSession?.user_id || userSession?.username || 'Freelancer';
  const isDemo = currentFlId === 'demo_freelancer';

  // Global Workspace Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [liveConversations, setLiveConversations] = useState([]);
  const [apiSearchResults, setApiSearchResults] = useState(null);
  const searchContainerRef = useRef(null);

  // Debounce search query to avoid lag / excess queries
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch backend global search as supplement
  useEffect(() => {
    const q = debouncedSearchQuery.trim();
    if (q.length > 0) {
      setIsSearchOpen(true);
      fetch(`${BACKEND_URL}/api/search/?role=freelancer&user_id=${encodeURIComponent(currentFlId)}&q=${encodeURIComponent(q)}`)
        .then(res => res.json())
        .then(data => {
          if (data && data.results) {
            setApiSearchResults(data.results);
          }
        })
        .catch(() => {});
    } else {
      setIsSearchOpen(false);
      setApiSearchResults(null);
    }
  }, [debouncedSearchQuery, currentFlId]);

  // Click outside and escape key handling
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsSearchOpen(false);
    };
    const handleClickOutside = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const myProfileData = useMemo(() => {
    if (isDemo) {
      return {
        name: 'Alex Mercer',
        user_id: 'demo_freelancer',
        title: 'Senior React, PyTorch & Django Architect',
        headline: 'Senior React, PyTorch & Django Architect',
        location: 'San Francisco, CA',
        hourlyRate: '₹4,000 / hr',
        availabilityStatus: 'Available for Work',
        availableHours: '40 hrs/week',
        yearsExperience: '7+',
        projectsCompleted: '24',
        jobSuccessRate: '100%',
        onTimeDelivery: '98%',
        lifetimeEarnings: '₹2,89,000',
        bio: 'Senior Full Stack & Artificial Intelligence Engineer with 7+ years of experience constructing high-performance RESTful APIs, deep learning inference pipelines, and real-time React web applications.',
        skills: ['React.js', 'Python Django', 'PyTorch ML', 'PostgreSQL', 'Tailwind CSS', 'D3.js', 'REST API Architecture', 'OWASP Security', 'FastAPI'],
        completenessPercentage: 95
      };
    }
    return {
      name: currentFlName,
      user_id: currentFlId,
      title: '',
      headline: '',
      location: '',
      hourlyRate: '₹0 / hr',
      availabilityStatus: 'Available for Work',
      availableHours: '40 hrs/week',
      yearsExperience: '0',
      projectsCompleted: '0',
      jobSuccessRate: '100%',
      onTimeDelivery: '100%',
      lifetimeEarnings: '₹0',
      bio: '',
      skills: [],
      completenessPercentage: 20
    };
  }, [currentFlId, currentFlName, isDemo]);

  const [headerAvatar, setHeaderAvatar] = useState(() => {
    let av = userSession?.avatar_url || '';
    if (!av && currentFlId) {
      try {
        const cached = JSON.parse(localStorage.getItem(`freematch_profile_${currentFlId}`) || '{}');
        av = cached.avatar_url || '';
      } catch (e) {}
    }
    return av;
  });

  useEffect(() => {
    const handleAvatarUpdate = (e) => {
      const newAv = e?.detail?.avatar_url;
      if (typeof newAv === 'string') {
        setHeaderAvatar(newAv);
      } else if (currentFlId) {
        try {
          const cached = JSON.parse(localStorage.getItem(`freematch_profile_${currentFlId}`) || '{}');
          if (cached.avatar_url !== undefined) setHeaderAvatar(cached.avatar_url);
        } catch (err) {}
      }
    };
    window.addEventListener('freematch_user_avatar_event', handleAvatarUpdate);
    return () => {
      window.removeEventListener('freematch_user_avatar_event', handleAvatarUpdate);
    };
  }, [currentFlId]);

  const loadFreelancerContracts = React.useCallback(() => {
    if (!currentFlId) {
      setFreelancerDbContracts([]);
      return;
    }
    fetch(`${BACKEND_URL}/api/contracts/?freelancer_id=${encodeURIComponent(currentFlId)}`)
      .then(res => res.json())
      .then(apiContracts => {
        if (Array.isArray(apiContracts)) {
          setFreelancerDbContracts(apiContracts);
        }
      })
      .catch(() => {});
  }, [currentFlId]);

  const loadFreelancerFinancials = React.useCallback(() => {
    if (!currentFlId) {
      setFreelancerFinancials(null);
      return;
    }
    fetch(`${BACKEND_URL}/api/freelancer-financials/?freelancer_id=${encodeURIComponent(currentFlId)}`)
      .then(res => res.json())
      .then(data => {
        if (data && typeof data.available_balance !== 'undefined') {
          setFreelancerFinancials(data);
        }
      })
      .catch(() => {});
  }, [currentFlId]);

  const handleSubmitMilestoneForReview = async (milestoneId) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/contracts/milestones/${milestoneId}/status/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'Submitted for Review',
          user_id: currentFlId
        })
      });
      const data = await res.json();
      if (res.ok) {
        setToast({ message: 'Milestone deliverable submitted to client for review!', type: 'success' });
        loadFreelancerContracts();
        loadFreelancerFinancials();
        setSelectedContractDetail(null);
      } else {
        setToast({ message: data.error || 'Failed to submit milestone', type: 'error' });
      }
    } catch (err) {
      setToast({ message: 'Network error submitting milestone.', type: 'error' });
    }
  };

  const loadFreelancerTasks = React.useCallback(() => {
    if (!currentFlId) {
      setFreelancerDbTasks([]);
      return;
    }
    fetch(`${BACKEND_URL}/api/sprint-tasks/?freelancer=${encodeURIComponent(currentFlId)}`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          const mapped = data.map(t => ({
            ...t,
            project: t.project || t.projectTitle || 'Enterprise Project',
            assignee: t.assignee || 'Assigned Freelancer'
          }));
          setFreelancerDbTasks(mapped);
        }
      })
      .catch(() => {});
  }, [currentFlId]);

  const loadFreelancerProposals = React.useCallback(() => {
    if (!currentFlId) {
      setProposals([]);
      return;
    }
    fetch(`${BACKEND_URL}/api/proposals/?freelancer_id=${encodeURIComponent(currentFlId)}`)
      .then(res => res.json())
      .then(apiProps => {
        if (Array.isArray(apiProps)) {
          setProposals(apiProps);
          try {
            localStorage.setItem('freematch_shared_proposals', JSON.stringify(apiProps));
          } catch (e) {}
        }
      })
      .catch(() => {});
  }, [currentFlId]);

  const loadFreelancerProfileVerification = React.useCallback(() => {
    if (!currentFlId) return;
    fetch(`${BACKEND_URL}/api/freelancer-profile/?username=${encodeURIComponent(currentFlId)}`)
      .then(res => res.json())
      .then(data => {
        if (data) {
          setFreelancerVerificationInfo({
            verified: Boolean(data.verified),
            verification_status: data.verification_status || (data.verified ? 'Approved' : 'Pending'),
            verification_rejection_reason: data.verification_rejection_reason || '',
            resume_name: data.resume_name || 'Freelancer_Verification_Doc.pdf'
          });
        }
      })
      .catch(() => {});
  }, [currentFlId]);

  const loadFreelancerScrumTasks = React.useCallback(async () => {
    if (!userSession?.token) {
      setFreelancerScrumTasks([]);
      return;
    }
    setFlScrumTasksLoading(true);
    setFlScrumTasksError('');
    try {
      const res = await fetch(`${BACKEND_URL}/api/freelancer/scrum-tasks/`, {
        headers: { Authorization: `Bearer ${userSession.token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFlScrumTasksError(data.error || data.detail || 'Unable to load Scrum Sprint tasks.');
      } else {
        setFreelancerScrumTasks(Array.isArray(data.tasks) ? data.tasks : []);
      }
    } catch (err) {
      setFlScrumTasksError('Network error while loading Scrum Sprint tasks.');
    } finally {
      setFlScrumTasksLoading(false);
    }
  }, [userSession?.token]);

  const handleOpenFlScrumTask = (t) => {
    setSelectedFlScrumTask(t);
    setFlScrumStatusUpdate(t.status || 'To Do');
    setFlScrumBlockerNote(t.blocker_description || '');
    setFlScrumComment('');
  };

  const handleUpdateFlScrumTask = async (e) => {
    e.preventDefault();
    if (!selectedFlScrumTask || !userSession?.token) return;
    setFlScrumSaving(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/freelancer/scrum-tasks/${selectedFlScrumTask.id}/`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userSession.token}`,
        },
        body: JSON.stringify({
          status: flScrumStatusUpdate,
          blocker_description: flScrumBlockerNote,
          ...(flScrumComment.trim() ? { comment: flScrumComment.trim() } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast({ message: data.error || data.detail || 'Unable to update Scrum task.', type: 'error' });
      } else {
        setToast({ message: data.message || 'Sprint task updated successfully.', type: 'success' });
        setSelectedFlScrumTask(null);
        loadFreelancerScrumTasks();
      }
    } catch (err) {
      setToast({ message: 'Network error updating Scrum task.', type: 'error' });
    } finally {
      setFlScrumSaving(false);
    }
  };

  const loadFreelancerReviews = React.useCallback(() => {
    if (!currentFlId) {
      setFreelancerDbReviews([]);
      return;
    }
    fetch(`${BACKEND_URL}/api/reviews/?freelancer=${encodeURIComponent(currentFlId)}`)
      .then(res => res.json())
      .then(apiReviews => {
        let combined = Array.isArray(apiReviews) ? apiReviews : [];
        if (currentFlName && currentFlName !== currentFlId) {
          fetch(`${BACKEND_URL}/api/reviews/?freelancer=${encodeURIComponent(currentFlName)}`)
            .then(res => res.json())
            .then(nameReviews => {
              if (Array.isArray(nameReviews) && nameReviews.length > 0) {
                combined = [...combined, ...nameReviews];
              }
              const uniqueMap = new Map();
              combined.forEach(r => {
                if (r) {
                  const key = r.id || `${r.reviewer_username || r.reviewer}_${r.projectTitle}`;
                  if (!uniqueMap.has(key)) uniqueMap.set(key, r);
                }
              });
              setFreelancerDbReviews(Array.from(uniqueMap.values()));
            })
            .catch(() => {
              setFreelancerDbReviews(combined);
            });
        } else {
          setFreelancerDbReviews(combined);
        }
      })
      .catch(() => {});
  }, [currentFlId, currentFlName]);

  const reviewStats = useMemo(() => {
    let list = Array.isArray(freelancerDbReviews) ? [...freelancerDbReviews] : [];

    if (isDemo && list.length === 0) {
      return {
        hasReviews: true,
        avgRatingStr: '4.9 / 5',
        reviewCount: 12,
        subtitle: 'Based on 12 verified reviews'
      };
    }

    if (list.length === 0) {
      return {
        hasReviews: false,
        avgRatingStr: 'No ratings yet',
        reviewCount: 0,
        subtitle: 'Based on verified reviews'
      };
    }

    const validRatings = list.map(r => Number(r.rating || 0)).filter(r => r > 0);
    if (validRatings.length === 0) {
      return {
        hasReviews: false,
        avgRatingStr: 'No ratings yet',
        reviewCount: 0,
        subtitle: 'Based on verified reviews'
      };
    }

    const sum = validRatings.reduce((a, b) => a + b, 0);
    const avg = sum / validRatings.length;
    const count = validRatings.length;

    return {
      hasReviews: true,
      avgRatingStr: `${avg.toFixed(1)} / 5`,
      reviewCount: count,
      subtitle: `Based on ${count} verified ${count === 1 ? 'review' : 'reviews'}`
    };
  }, [freelancerDbReviews, isDemo]);

  const myProjectsList = useMemo(() => {
    const combined = [];
    const seenIds = new Set();

    if (Array.isArray(freelancerDbContracts) && freelancerDbContracts.length > 0) {
      freelancerDbContracts.forEach(c => {
        const pId = c.projectId || c.contractId || c.id || `proj_ctr_${c.id}`;
        if (!seenIds.has(pId)) {
          seenIds.add(pId);
          combined.push({
            id: pId,
            contractId: c.contractId || c.id || 'CTR-9938',
            title: c.projectName || c.project || c.title || 'AI powered document analysis system',
            client: c.clientName || c.client || 'Client',
            clientEmail: c.clientEmail || 'Abhilashkk123@gmail.com',
            category: c.category || 'Software Development',
            description: c.description || 'AI powered document analysis system.',
            budget: c.agreedAmount || c.agreed_amount || c.amount || '₹45,000',
            agreedAmount: c.agreedAmount || c.agreed_amount || c.amount || '₹45,000',
            agreed_amount: c.agreedAmount || c.agreed_amount || c.amount || '₹45,000',
            duration: c.duration || '3 Weeks',
            startDate: c.startDate || 'Sep 8, 2026',
            deadline: c.deadline || c.endDate || 'Sep 29, 2026',
            status: c.status || 'Active',
            approvalStatus: c.approvalStatus || c.approval_status || 'Approved',
            rejectionReason: c.rejectionReason || c.rejection_reason || '',
            milestones: c.milestones || []
          });
        }
      });
    }

    if (isDemo && combined.length === 0) {
      combined.push({
        id: 'proj_demo_9938',
        contractId: 'CTR-9938',
        title: 'AI powered document analysis system',
        client: 'Abhilash KK',
        clientEmail: 'Abhilashkk123@gmail.com',
        category: 'Artificial Intelligence / ML',
        description: 'AI powered document analysis system with automated OCR classification, NLP extraction, and secure cloud storage integration.',
        budget: '₹45,000',
        duration: '3 Weeks',
        startDate: 'Sep 8, 2026',
        deadline: 'Sep 29, 2026',
        status: 'In Progress',
        approvalStatus: 'Approved',
        rejectionReason: '',
        milestones: [
          { id: 'm1', title: 'Document OCR & NLP Model Integration', status: 'Completed', amount: '₹22,500' },
          { id: 'm2', title: 'REST API & Dashboard Workflows', status: 'In Progress', amount: '₹22,500' }
        ]
      });
    }

    return combined;
  }, [freelancerDbContracts, isDemo]);

  const getProjectProgress = (proj) => {
    const projectTasks = freelancerDbTasks.filter(t => 
      (t.project || t.projectName || '').toLowerCase().trim() === (proj.title || '').toLowerCase().trim() ||
      (t.contractId || '').toLowerCase() === (proj.contractId || '').toLowerCase()
    );
    if (projectTasks.length > 0) {
      const done = projectTasks.filter(t => (t.status || '').toLowerCase() === 'done' || (t.status || '').toLowerCase() === 'completed').length;
      return { done, total: projectTasks.length, percentage: Math.round((done / projectTasks.length) * 100) };
    }
    if (Array.isArray(proj.milestones) && proj.milestones.length > 0) {
      const done = proj.milestones.filter(m => (m.status || '').toLowerCase() === 'completed' || (m.status || '').toLowerCase() === 'approved').length;
      return { done, total: proj.milestones.length, percentage: Math.round((done / proj.milestones.length) * 100) };
    }
    const isDone = (proj.status || '').toLowerCase() === 'completed';
    return { done: isDone ? 3 : 2, total: 3, percentage: isDone ? 100 : 66 };
  };

  const filteredMyProjects = useMemo(() => {
    return myProjectsList.filter(proj => {
      const q = myProjectsSearchQuery.toLowerCase().trim();
      const matchesSearch = !q || (
        (proj.title || '').toLowerCase().includes(q) ||
        (proj.client || '').toLowerCase().includes(q) ||
        (proj.category || '').toLowerCase().includes(q) ||
        (proj.contractId || '').toLowerCase().includes(q) ||
        (proj.description || '').toLowerCase().includes(q)
      );

      const status = (proj.status || '').toLowerCase().trim();
      let matchesFilter = true;
      if (myProjectsFilter === 'In Progress') {
        matchesFilter = status === 'in progress' || status === 'active';
      } else if (myProjectsFilter === 'Completed') {
        matchesFilter = status === 'completed';
      } else if (myProjectsFilter === 'Active') {
        matchesFilter = status !== 'completed' && status !== 'cancelled';
      }

      return matchesSearch && matchesFilter;
    });
  }, [myProjectsList, myProjectsSearchQuery, myProjectsFilter]);

  // Sync proposals and jobs across components via storage events
  React.useEffect(() => {
    const handleSync = () => {
      const savedProposals = localStorage.getItem('freematch_shared_proposals');
      if (savedProposals) {
        try {
          const parsed = JSON.parse(savedProposals);
          if (Array.isArray(parsed)) setProposals(parsed);
        } catch (e) {}
      }
      const savedProjects = localStorage.getItem('freematch_shared_projects');
      if (savedProjects) {
        try {
          const parsed = JSON.parse(savedProjects);
          if (Array.isArray(parsed)) {
            const activeProjects = parsed.filter(p => {
              const st = (p.status || '').toLowerCase().trim();
              const appSt = (p.approval_status || p.approvalStatus || 'Approved').toLowerCase().trim();
              const isApproved = appSt === 'approved';
              const isClosedOrDone = st === 'closed' || st === 'cancelled' || st === 'completed' || st === 'in progress';
              const isAssigned = Boolean(p.hiredFreelancer || p.freelancer || p.assigned_freelancer);
              return isApproved && !isClosedOrDone && !isAssigned;
            });
            setJobs(activeProjects.map((p, idx) => ({
              id: p.id || `job_${idx}`,
              title: p.title || 'AI Project',
              client: p.clientName || p.client || 'Enterprise Client',
              clientId: p.clientId || p.client_id || p.client || 'client',
              client_id: p.clientId || p.client_id || p.client || 'client',
              budget: p.budget || '₹4,500',
              duration: p.duration || '3 Weeks',
              category: p.category || 'Software Development',
              status: p.status || 'Open for Bids',
              description: p.description || 'AI model fine-tuning and API integration.',
              skills: p.requiredSkills || p.skills || ['Python', 'PyTorch', 'Django'],
              posted: p.postedDate || p.posted || 'Just now',
              attachedFile: p.attachedFile || (p.attached_file_name || p.attached_file_url ? {
                name: p.attached_file_name || 'Project Document.pdf',
                url: p.attached_file_url || '',
                size: 'PDF Document',
                type: 'application/pdf',
                isImage: Boolean(p.attached_file_name && /\.(jpg|jpeg|png|webp|gif)$/i.test(p.attached_file_name))
              } : null),
              abstract: p.abstract || null,
              milestones: p.milestones || p.milestoneItems || []
            })));
          }
        } catch (e) {}
      }
    };

    const loadMarketplaceProjects = () => {
      fetch(`${BACKEND_URL}/api/projects/`)
        .then(res => res.json())
        .then(apiProjects => {
          if (Array.isArray(apiProjects)) {
            const activeOnly = apiProjects.filter(p => {
              const st = (p.status || '').toLowerCase().trim();
              const appStatus = (p.approval_status || p.approvalStatus || 'Approved').toLowerCase().trim();
              const isApproved = appStatus === 'approved';
              const isClosedOrDone = st === 'closed' || st === 'cancelled' || st === 'completed' || st === 'in progress';
              const isAssigned = Boolean(p.hiredFreelancer || p.freelancer || p.assigned_freelancer);
              return isApproved && !isClosedOrDone && !isAssigned;
            });
            const seen = new Set();
            const uniqueMapped = [];
            activeOnly.forEach((p, idx) => {
              const normTitle = (p.title || '').trim().toLowerCase();
              const key = p.id ? String(p.id) : normTitle;
              if (!seen.has(key) && !seen.has(normTitle)) {
                seen.add(key);
                seen.add(normTitle);
                uniqueMapped.push({
                  id: p.id || `job_${idx}`,
                  title: p.title || 'AI Project',
                  client: p.client || p.client_name || p.clientName || 'Enterprise Client',
                  clientId: p.client_id || p.clientId || p.client || 'client',
                  client_id: p.client_id || p.clientId || p.client || 'client',
                  budget: p.budget || '₹4,500',
                  duration: p.duration || '3 Weeks',
                  category: p.category || 'Software Development',
                  status: p.status || 'Open for Bids',
                  description: p.description || 'AI model fine-tuning and API integration.',
                  skills: Array.isArray(p.skills) ? p.skills : (typeof p.skills === 'string' ? p.skills.split(',').map(s => s.trim()).filter(Boolean) : ['Python', 'Django']),
                  posted: p.postedDate || p.posted || 'Just now',
                  attachedFile: p.attachedFile || (p.attached_file_name || p.attached_file_url ? {
                    name: p.attached_file_name || 'Project Document.pdf',
                    url: p.attached_file_url || '',
                    size: 'PDF Document',
                    type: 'application/pdf',
                    isImage: Boolean(p.attached_file_name && /\.(jpg|jpeg|png|webp|gif)$/i.test(p.attached_file_name))
                  } : null),
                  abstract: p.abstract || null,
                  milestones: p.milestones || p.milestoneItems || []
                });
              }
            });
            setJobs(uniqueMapped);
            try {
              localStorage.setItem('freematch_shared_projects', JSON.stringify(uniqueMapped));
            } catch (e) {}
          }
        })
        .catch(() => {});
    };

    const loadBackendNotifs = async () => {
      const cUserId = (userSession?.user_id || userSession?.username || userSession?.email || userSession?.id || '').toString().trim();
      if (cUserId) {
        const notifs = await fetchNotifications(cUserId);
        setNotifications(Array.isArray(notifs) ? notifs : []);
      } else {
        setNotifications([]);
      }
    };

    handleSync();
    loadMarketplaceProjects();
    loadBackendNotifs();

    const loadMessagesCount = () => {
      if (!currentFlId) {
        setMessagesCount(0);
        return;
      }
      fetch(`${BACKEND_URL}/api/messages/?user_id=${encodeURIComponent(currentFlId)}`)
        .then(res => res.json())
        .then(data => {
          if (data && Array.isArray(data.conversations)) {
            setMessagesCount(data.conversations.length);
            setLiveConversations(data.conversations);
          }
        })
        .catch(() => {});
    };

    loadFreelancerProposals();
    loadFreelancerContracts();
    loadFreelancerFinancials();
    loadFreelancerTasks();
    loadFreelancerScrumTasks();
    loadMessagesCount();
    loadFreelancerProfileVerification();
    loadFreelancerReviews();

    window.addEventListener('storage', handleSync);
    window.addEventListener('storage', loadFreelancerProposals);
    window.addEventListener('storage', loadFreelancerProfileVerification);
    window.addEventListener('storage', loadFreelancerReviews);
    window.addEventListener('freematch_shared_event', handleSync);
    window.addEventListener('freematch_shared_event', loadMarketplaceProjects);
    window.addEventListener('freematch_shared_event', loadFreelancerProposals);
    window.addEventListener('freematch_shared_event', loadFreelancerContracts);
    window.addEventListener('freematch_shared_event', loadFreelancerFinancials);
    window.addEventListener('freematch_shared_event', loadFreelancerTasks);
    window.addEventListener('freematch_shared_event', loadMessagesCount);
    window.addEventListener('freematch_shared_event', loadFreelancerProfileVerification);
    window.addEventListener('freematch_shared_event', loadFreelancerReviews);
    window.addEventListener('freematch_review_submitted', loadFreelancerReviews);
    window.addEventListener('freematch_user_verification_event', loadFreelancerProfileVerification);
    window.addEventListener('freematch_kanban_event', loadFreelancerTasks);
    window.addEventListener('freematch_notification_event', loadBackendNotifs);
    window.addEventListener('focus', loadMarketplaceProjects);

    return () => {
      window.removeEventListener('storage', handleSync);
      window.removeEventListener('storage', loadFreelancerProposals);
      window.removeEventListener('storage', loadFreelancerReviews);
      window.removeEventListener('freematch_shared_event', handleSync);
      window.removeEventListener('freematch_shared_event', loadMarketplaceProjects);
      window.removeEventListener('freematch_shared_event', loadFreelancerProposals);
      window.removeEventListener('freematch_shared_event', loadFreelancerContracts);
      window.removeEventListener('freematch_shared_event', loadFreelancerFinancials);
      window.removeEventListener('freematch_shared_event', loadFreelancerTasks);
      window.removeEventListener('freematch_shared_event', loadMessagesCount);
      window.removeEventListener('freematch_shared_event', loadFreelancerReviews);
      window.removeEventListener('freematch_review_submitted', loadFreelancerReviews);
      window.removeEventListener('freematch_kanban_event', loadFreelancerTasks);
      window.removeEventListener('freematch_notification_event', loadBackendNotifs);
      window.removeEventListener('focus', loadMarketplaceProjects);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userSession]);

  const handleOpenProjectDocPreview = (job) => {
    if (!job) return;
    const attached = job.attachedFile || (job.attached_file_name || job.attached_file_url ? {
      name: job.attached_file_name,
      url: job.attached_file_url
    } : null);

    if (!attached || (!attached.url && !attached.name && !job.attached_file_url && !job.attached_file_name)) {
      setToast({ message: 'No project technical document is attached to this posting.', type: 'error' });
      return;
    }

    const fileName = attached.name || job.attached_file_name || 'Project_Specification.pdf';
    const isImage = Boolean(attached.isImage || /\.(jpg|jpeg|png|webp|gif)$/i.test(fileName));
    const cleanProjId = String(job.project_id || job.id || '').replace('proj_', '').trim();

    // Construct full URLs that work in dev and on deployed Vercel + Render
    let rawUrl = attached.url || job.attached_file_url || '';
    let previewUrl = '';
    let downloadUrl = '';

    if (rawUrl && (rawUrl.startsWith('data:image/') || rawUrl.startsWith('data:application/pdf') || rawUrl.startsWith('data:'))) {
      previewUrl = rawUrl;
      downloadUrl = rawUrl;
    } else if (cleanProjId && cleanProjId.length > 0 && !isNaN(Number(cleanProjId))) {
      previewUrl = `${BACKEND_URL}/api/projects/${cleanProjId}/document/`;
      downloadUrl = `${BACKEND_URL}/api/projects/${cleanProjId}/document/?download=true`;
    } else if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
      previewUrl = rawUrl;
      downloadUrl = rawUrl.includes('?') ? `${rawUrl}&download=true` : `${rawUrl}?download=true`;
    } else if (rawUrl.startsWith('/api/')) {
      previewUrl = `${BACKEND_URL}${rawUrl}`;
      downloadUrl = `${BACKEND_URL}${rawUrl}${rawUrl.includes('?') ? '&' : '?'}download=true`;
    } else if (rawUrl.startsWith('/media/')) {
      previewUrl = `${BACKEND_URL}${rawUrl}`;
      downloadUrl = `${BACKEND_URL}${rawUrl}`;
    } else {
      previewUrl = `${BACKEND_URL}/api/projects/0/document/?filename=${encodeURIComponent(fileName)}`;
      downloadUrl = `${BACKEND_URL}/api/projects/0/document/?filename=${encodeURIComponent(fileName)}&download=true`;
    }

    setProjectDocPreviewModal({
      projectTitle: job.title || 'Project Specification',
      clientName: job.client || job.client_name || 'Client',
      fileName: fileName,
      fileSize: attached.size || 'PDF Document',
      url: previewUrl,
      downloadUrl: downloadUrl,
      isImage: isImage,
      loading: true,
      error: null
    });
  };

  const handleDownloadAttachedDoc = async (docModal) => {
    if (!docModal) return;
    const dlUrl = docModal.downloadUrl || docModal.url;
    const fileName = docModal.fileName || 'Project_Document.pdf';

    try {
      if (dlUrl.startsWith('data:')) {
        const a = document.createElement('a');
        a.href = dlUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setToast({ message: `Downloaded ${fileName}`, type: 'success' });
        return;
      }

      const res = await fetch(dlUrl);
      if (res.ok) {
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
        setToast({ message: `Downloaded ${fileName}`, type: 'success' });
      } else {
        window.open(dlUrl, '_blank');
      }
    } catch (e) {
      window.open(dlUrl, '_blank');
    }
  };

  const handleDownloadContractPDF = (contract) => {
    const cId = contract.contractId || contract.id || 'CTR-9024';
    const cProject = contract.projectName || contract.project || 'AI System Architecture';
    const cClient = contract.clientName || contract.client || 'Enterprise Client';
    const cFreelancer = contract.freelancerName || contract.freelancer || userSession?.name || userSession?.username || 'Freelancer';
    const cAmount = contract.agreedAmount || contract.amount || '₹1,50,000';
    const cStartDate = contract.startDate || 'Sep 8, 2026';
    const cDeadline = contract.deadline || contract.endDate || calculateProjectDeadline(cStartDate, contract.duration || '1 Month');
    const cStatus = contract.status || 'Active';

    const pdfWindow = window.open('', '_blank');
    pdfWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>FreeMatch AI Contract Document - ${cId}</title>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
        <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
        <style>
          body { font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; padding: 40px; color: #0f172a; line-height: 1.6; }
          .header { border-bottom: 3px solid #2563eb; padding-bottom: 20px; margin-bottom: 30px; display: flex; justify-content: space-between; align-items: flex-start; }
          .brand { font-family: 'Instrument Serif', Georgia, serif; color: #2563eb; font-size: 32px; font-weight: 400; letter-spacing: -0.02em; }
          .sub { color: #64748b; font-size: 12px; font-weight: 700; text-transform: uppercase; margin-top: 4px; letter-spacing: 0.05em; }
          .contract-badge { background: #eff6ff; color: #2563eb; padding: 8px 18px; border-radius: 12px; font-size: 15px; font-weight: 800; border: 1px solid #bfdbfe; }
          .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 30px; }
          .box { background: #f8fafc; border: 1px solid #e2e8f0; padding: 20px; border-radius: 16px; }
          .box-title { margin: 0 0 8px 0; color: #64748b; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; font-weight: 800; }
          .box-val { margin: 0; font-size: 15px; font-weight: 800; color: #0f172a; }
          .box-sub { margin: 4px 0 0 0; font-size: 12px; color: #64748b; font-weight: 500; }
          .table { width: 100%; border-collapse: collapse; margin-top: 15px; margin-bottom: 30px; }
          .table th, .table td { border: 1px solid #e2e8f0; padding: 12px 16px; text-align: left; font-size: 13px; }
          .table th { background: #f1f5f9; color: #475569; font-weight: 800; text-transform: uppercase; font-size: 11px; }
          .footer { margin-top: 60px; border-top: 1px solid #e2e8f0; padding-top: 20px; font-size: 11px; color: #94a3b8; text-align: center; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="brand">FREE MATCH AI</div>
            <div class="sub">FREELANCER CONTRACT AGREEMENT & ESCROW TERMS</div>
          </div>
          <div class="contract-badge">${cId}</div>
        </div>

        <div class="grid">
          <div class="box">
            <div class="box-title">CLIENT NAME</div>
            <div class="box-val">${cClient}</div>
          </div>
          <div class="box">
            <div class="box-title">FREELANCER NAME</div>
            <div class="box-val">${cFreelancer}</div>
          </div>
        </div>

        <div class="box" style="margin-bottom: 30px;">
          <div class="box-title">PROJECT DETAILS & FINANCIAL AGREEMENT</div>
          <table class="table" style="margin-top: 10px; margin-bottom: 0;">
            <tr><th>Project Title</th><td>${cProject}</td></tr>
            <tr><th>Contract Status</th><td><strong style="color: #2563eb;">${cStatus}</strong></td></tr>
            <tr><th>Agreed Total Budget</th><td><strong>${cAmount}</strong></td></tr>
            <tr><th>Start Date</th><td>${cStartDate}</td></tr>
            <tr><th>Target Deadline</th><td>${cDeadline}</td></tr>
            <tr><th>Escrow Protection</th><td>Funded & Encrypted via FreeMatch AI Escrow</td></tr>
          </table>
        </div>

        <h3 style="font-size: 15px; font-weight: 800; color:#0f172a; margin-top: 25px; margin-bottom: 10px;">Agreed Milestone Deliverables (Sprint Tasks)</h3>
        <table class="table">
          <thead>
            <tr>
              <th>Milestone</th>
              <th>Sprint Task Deliverable</th>
              <th>Agreed Amount</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${(contract.milestones && contract.milestones.length > 0) ? contract.milestones.map((m, i) => `
              <tr>
                <td>Phase ${m.number || i + 1}</td>
                <td>${m.title}</td>
                <td><strong style="color:#0f172a;">${m.amount || '₹2,500'}</strong></td>
                <td><span style="color:${(m.status || '').toLowerCase() === 'approved' || (m.status || '').toLowerCase() === 'completed' ? '#16a34a' : (m.status || '').toLowerCase() === 'under review' ? '#d97706' : '#2563eb'}; font-weight:bold;">${m.status || 'Pending'}</span></td>
              </tr>
            `).join('') : `
              <tr>
                <td>Phase 1</td>
                <td>PyTorch Model Optimization & TensorRT Quantization</td>
                <td><strong style="color:#0f172a;">₹2,500</strong></td>
                <td><span style="color:#d97706; font-weight:bold;">Under Review</span></td>
              </tr>
              <tr>
                <td>Phase 2</td>
                <td>CUDA Parallel Execution & vLLM Memory Profiling</td>
                <td><strong style="color:#0f172a;">₹2,500</strong></td>
                <td><span style="color:#2563eb; font-weight:bold;">In Progress</span></td>
              </tr>
            `}
          </tbody>
        </table>

        <div style="margin-top: 40px; font-size: 12px; color: #475569;">
          <p><strong>Legal Binding Declaration:</strong> This digital agreement represents an authenticated contract between the Client and Freelancer on the FreeMatch AI platform. Terms and milestones are synchronized directly with active Sprint Task Board deliverables under encrypted platform governance.</p>
        </div>

        <div class="footer">
          FreeMatch AI Platform • Digitally Signed & Verified Document • ${new Date().toLocaleDateString()}
        </div>

        <script>window.print();</script>
      </body>
      </html>
    `);
    pdfWindow.document.close();
  };

  const handleSubmitBid = async (e) => {
    e.preventDefault();
    if (!selectedJob) return;

    if (!isMilestoneAllocationValid) {
      setToast({ message: 'Milestone allocation must equal your total bid amount.', type: 'error' });
      return;
    }

    const currentFlId = (userSession?.user_id || userSession?.username || userSession?.email || '').toLowerCase().trim();
    const flName = userSession?.name || userSession?.username || userSession?.user_id || 'Freelancer';
    const targetClientId = selectedJob.clientId || selectedJob.client_id || selectedJob.client || 'client';

    const formattedMilestones = bidMilestoneAllocations.map(m => ({
      title: m.title,
      amount: m.amount ? (String(m.amount).startsWith('₹') ? m.amount : `₹${m.amount}`) : '₹0'
    }));

    let proposalDbId = null;
    try {
      const res = await fetch(`${BACKEND_URL}/api/proposals/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: selectedJob.id,
          project_title: selectedJob.title,
          freelancer_id: currentFlId || flName,
          freelancer: flName,
          bid_amount: `₹${bidAmount}`,
          delivery_time: deliveryTime,
          cover_letter: coverLetter,
          milestones: formattedMilestones
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.id) {
          proposalDbId = data.id;
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        if (errData.error) {
          setToast({ message: errData.error, type: 'error' });
          return;
        }
      }
    } catch (e) {
      console.warn('Backend proposal submission note:', e);
    }

    const newProposal = {
      id: proposalDbId || `pr_${Date.now()}`,
      db_id: proposalDbId ? String(proposalDbId).replace('prop_', '') : null,
      projectId: selectedJob.id,
      projectTitle: selectedJob.title,
      clientName: selectedJob.client,
      client: selectedJob.client,
      clientId: targetClientId,
      client_id: targetClientId,
      freelancerName: flName,
      freelancer: flName,
      user_id: currentFlId,
      freelancer_id: currentFlId,
      freelancerRole: 'Freelancer Specialist',
      bidAmount: `₹${bidAmount}`,
      bid: `₹${bidAmount}`,
      deliveryTime: deliveryTime,
      delivery: deliveryTime,
      coverLetter: coverLetter,
      milestones: formattedMilestones,
      status: 'Submitted / Under Review',
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    };

    const currentShared = JSON.parse(localStorage.getItem('freematch_shared_proposals') || '[]');
    const updatedProposals = [newProposal, ...currentShared];
    localStorage.setItem('freematch_shared_proposals', JSON.stringify(updatedProposals));
    if (currentFlId) {
      const userKey = `freematch_user_${currentFlId}_proposals`;
      const currentScoped = JSON.parse(localStorage.getItem(userKey) || '[]');
      localStorage.setItem(userKey, JSON.stringify([newProposal, ...currentScoped]));
    }
    setProposals(updatedProposals);

    setShowBidModal(false);
    setCoverLetter('');
    setToast({ message: `Proposal submitted successfully for "${selectedJob.title}"!`, type: 'success' });
    setActiveTab('proposals');

    window.dispatchEvent(new Event('storage'));
    window.dispatchEvent(new Event('freematch_shared_event'));
    window.dispatchEvent(new Event('freematch_notification_event'));
  };

  const [selectedSprintProjectFilter, setSelectedSprintProjectFilter] = useState('All Assigned Projects');

  const handleViewSprintTask = (pr) => {
    const targetTitle = pr.project || pr.projectTitle;
    if (targetTitle) {
      setSelectedSprintProjectFilter(targetTitle);
    }
    setActiveTab('tasks');
    setToast({ message: `Opening Sprint Board for "${targetTitle}"`, type: 'info' });
  };

  const currentFlNameLower = (userSession?.name || '').toLowerCase().trim();

  const myProposalsCount = (() => {
    if (!currentFlId && !currentFlNameLower) return 0;
    return (proposals || []).filter(pr => {
      const fid = (pr.user_id || pr.freelancer_id || '').toLowerCase().trim();
      const fname = (pr.freelancer || pr.freelancerName || '').toLowerCase().trim();
      return (currentFlId && (fid === currentFlId || fname === currentFlId || fname.includes(currentFlId))) ||
             (currentFlNameLower && (fname === currentFlNameLower || fname.includes(currentFlNameLower)));
    }).length;
  })();

  return (
    <div className={`min-h-screen flex font-sans relative overflow-hidden transition-colors duration-200 ${
      isDark ? 'bg-[#030712] text-slate-100' : 'bg-white text-slate-900'
    }`}>
      <Toast message={toast?.message} type={toast?.type} onClose={() => setToast(null)} />
      
      {/* Background Glowing Orbs (Dark mode only) */}
      {isDark && (
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] rounded-full blur-[140px] pointer-events-none z-0 bg-blue-600/10"></div>
      )}

      {/* Mobile Sidebar Overlay Backdrop */}
      {mobileSidebarOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* FREELANCER PRODUCTIVITY SIDEBAR */}
      <aside className={`fixed lg:static top-0 bottom-0 left-0 z-50 w-64 flex-shrink-0 border-r flex flex-col justify-between p-6 transition-transform duration-200 lg:translate-x-0 backdrop-blur-xl ${
        mobileSidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0'
      } ${
        isDark ? 'bg-[#060e22]/90 border-slate-800/80' : 'bg-white/90 border-slate-200/90 shadow-xs'
      }`}>
        <div>
          {/* Logo */}
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold shadow-md">
                <Zap className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="font-extrabold text-base tracking-tight text-blue-500">FreeMatch AI</h1>
                <p className="text-xs text-slate-600 dark:text-slate-300 font-bold tracking-wider uppercase">Freelancer Workspace</p>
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

          <nav className="space-y-4 text-xs font-semibold">
            
            {/* 1. WORKSPACE */}
            <div className="space-y-1">
              <p className="px-3 text-xs font-extrabold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">WORKSPACE</p>
              {[
                { id: 'workspace', label: 'Dashboard', icon: LayoutDashboard },
                { id: 'jobs', label: 'Browse Jobs Feed', icon: Search },
                { id: 'proposals', label: 'My Submitted Bids', icon: Send, badge: myProposalsCount },
                { id: 'my_projects', label: 'My Projects', icon: FolderKanban, badge: myProjectsList.length }
              ].map(item => {
                const IconComp = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => { setActiveTab(item.id); setMobileSidebarOpen(false); }}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all cursor-pointer font-bold ${
                      activeTab === item.id 
                        ? 'bg-blue-600 text-white shadow-xs' 
                        : isDark ? 'text-slate-300 hover:bg-slate-800/60' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center space-x-2.5">
                      <IconComp className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge ? (
                      <span className={`px-2 py-0.5 rounded-full text-xs font-extrabold ${
                        activeTab === item.id ? 'bg-white/20 text-white' : 'bg-blue-100 text-blue-600'
                      }`}>{item.badge}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* 2. MANAGEMENT */}
            <div className="space-y-1">
              <p className="px-3 text-xs font-extrabold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">MANAGEMENT</p>
              {[
                { id: 'tasks', label: 'Sprint Task Board', icon: Kanban },
                { id: 'meetings', label: 'Project Meetings', icon: Video },
                { id: 'earnings', label: 'Earnings & Wallet', icon: Wallet },
                { id: 'contracts', label: 'Contracts', icon: FileText }
              ].map(item => {
                const IconComp = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => { setActiveTab(item.id); setMobileSidebarOpen(false); }}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all cursor-pointer font-bold ${
                      activeTab === item.id 
                        ? 'bg-blue-600 text-white shadow-xs' 
                        : isDark ? 'text-slate-300 hover:bg-slate-800/60' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center space-x-2.5">
                      <IconComp className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 3. COMMUNICATION */}
            <div className="space-y-1">
              <p className="px-3 text-xs font-extrabold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">COMMUNICATION</p>
              {[
                { id: 'messages', label: 'Messages', icon: MessageCircle, badge: messagesCount },
                { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotifCount }
              ].map(item => {
                const IconComp = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => { setActiveTab(item.id); setMobileSidebarOpen(false); }}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all cursor-pointer font-bold ${
                      activeTab === item.id 
                        ? 'bg-blue-600 text-white shadow-xs' 
                        : isDark ? 'text-slate-300 hover:bg-slate-800/60' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center space-x-2.5">
                      <IconComp className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge ? (
                      <span className={`px-2 py-0.5 rounded-full text-xs font-extrabold ${
                        activeTab === item.id ? 'bg-white/20 text-white' : 'bg-blue-100 text-blue-600'
                      }`}>{item.badge}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* 4. ACCOUNT */}
            <div className="space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800">
              <p className="px-3 text-xs font-extrabold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">ACCOUNT</p>
              <button onClick={() => { setActiveTab('profile'); setMobileSidebarOpen(false); }} className={`w-full flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl transition-all cursor-pointer font-bold ${
                activeTab === 'profile' 
                  ? 'bg-blue-600 text-white shadow-xs' 
                  : isDark ? 'text-slate-300 hover:bg-slate-800/60' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}>
                <UserCircle className="w-4 h-4" />
                <span>View Profile</span>
              </button>
              <button onClick={() => { setActiveTab('kyc'); setMobileSidebarOpen(false); }} className={`w-full flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl transition-all cursor-pointer font-bold ${
                activeTab === 'kyc' 
                  ? 'bg-blue-600 text-white shadow-xs' 
                  : isDark ? 'text-slate-300 hover:bg-slate-800/60' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}>
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span>KYC / Identity Verification</span>
              </button>
              <button onClick={() => { setActiveTab('reviews'); setMobileSidebarOpen(false); }} className={`w-full flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl transition-all cursor-pointer font-bold ${
                activeTab === 'reviews' 
                  ? 'bg-blue-600 text-white shadow-xs' 
                  : isDark ? 'text-slate-300 hover:bg-slate-800/60' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}>
                <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                <span>Client Reviews & Ratings</span>
              </button>
              <button onClick={() => { setActiveTab('settings'); setMobileSidebarOpen(false); }} className={`w-full flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl transition-all cursor-pointer font-bold ${
                activeTab === 'settings' 
                  ? 'bg-blue-600 text-white shadow-xs' 
                  : isDark ? 'text-slate-300 hover:bg-slate-800/60' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}>
                <Settings className="w-4 h-4" />
                <span>Settings</span>
              </button>
            </div>

          </nav>
        </div>
      </aside>

      {/* FREELANCER MAIN WORKSPACE */}
      <main id="freelancer-dashboard-main" className={`flex-1 flex flex-col min-w-0 overflow-y-auto ${isDark ? 'bg-[#030712]' : 'bg-white'}`}>
        
        {/* Top Bar */}
        <header className={`sticky top-0 z-30 px-4 sm:px-8 py-3 border-b border-slate-200/80 backdrop-blur-md flex items-center justify-between gap-2 sm:gap-4 ${isDark ? 'bg-[#030712]/90' : 'bg-white/90'}`}>
          <div className="flex items-center space-x-2 sm:space-x-3 flex-1 min-w-0 max-w-md">
            <button
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              aria-label="Open sidebar menu"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div className="relative w-full" ref={searchContainerRef}>
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-600 dark:text-slate-300">
              <Search className="w-4 h-4" />
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (!isSearchOpen && e.target.value.trim() !== '') setIsSearchOpen(true);
              }}
              onFocus={() => {
                if (searchQuery.trim() !== '') setIsSearchOpen(true);
              }}
              placeholder="Search available jobs, required skills, or clients..."
              className={`w-full pl-10 pr-8 py-2 border rounded-xl text-xs focus:outline-none focus:border-blue-500 ${
                isDark ? 'bg-[#081024] text-white border-slate-800' : 'bg-slate-50 text-slate-900 border-slate-200'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => { setSearchQuery(''); setIsSearchOpen(false); }}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer text-xs"
                title="Clear search"
              >
                ✕
              </button>
            )}

            {isSearchOpen && debouncedSearchQuery.trim() !== '' && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden z-50 p-3 space-y-3 max-h-96 overflow-y-auto">
                {(() => {
                  const q = debouncedSearchQuery.toLowerCase().trim();

                  // 1. AVAILABLE JOBS
                  const localJobs = jobs.filter(j => {
                    const title = (j.title || '').toLowerCase();
                    const cat = (j.category || '').toLowerCase();
                    const skills = (Array.isArray(j.skills) ? j.skills.join(' ') : (j.skills || '')).toLowerCase();
                    const client = (j.client || j.clientName || '').toLowerCase();
                    const desc = (j.description || '').toLowerCase();
                    return title.includes(q) || cat.includes(q) || skills.includes(q) || client.includes(q) || desc.includes(q);
                  });
                  const apiJobs = apiSearchResults?.jobs || [];
                  const seenJobKeys = new Set();
                  const matchingJobs = [];
                  [...localJobs, ...apiJobs].forEach(j => {
                    const k = (j.title || j.id || '').toLowerCase().trim();
                    if (!seenJobKeys.has(k)) {
                      seenJobKeys.add(k);
                      matchingJobs.push(j);
                    }
                  });

                  // 2. MY SUBMITTED BIDS
                  const localProps = proposals.filter(pr => {
                    const pTitle = (pr.projectTitle || pr.project || '').toLowerCase();
                    const cl = (pr.client || pr.clientName || '').toLowerCase();
                    const stat = (pr.status || '').toLowerCase();
                    return pTitle.includes(q) || cl.includes(q) || stat.includes(q);
                  });
                  const apiProps = apiSearchResults?.proposals || [];
                  const seenPropKeys = new Set();
                  const matchingProposals = [];
                  [...localProps, ...apiProps].forEach(pr => {
                    const k = (pr.projectTitle || pr.project || pr.id || '').toLowerCase().trim();
                    if (!seenPropKeys.has(k)) {
                      seenPropKeys.add(k);
                      matchingProposals.push(pr);
                    }
                  });

                  // 3. ASSIGNED / ACTIVE PROJECTS
                  const activeContracts = freelancerDbContracts.filter(c => (c.status || '').toLowerCase() === 'active');
                  const apiAssigned = apiSearchResults?.assigned_projects || [];
                  const seenAssignedKeys = new Set();
                  const matchingAssigned = [];
                  [...activeContracts, ...apiAssigned].forEach(c => {
                    const pName = (c.projectName || c.project || c.title || '').toLowerCase();
                    const cl = (c.clientName || c.client || '').toLowerCase();
                    if (pName.includes(q) || cl.includes(q)) {
                      const k = (c.projectName || c.project || c.id || '').toLowerCase().trim();
                      if (!seenAssignedKeys.has(k)) {
                        seenAssignedKeys.add(k);
                        matchingAssigned.push(c);
                      }
                    }
                  });

                  // 4. CONTRACTS
                  const localContracts = freelancerDbContracts.filter(c => {
                    const cid = (c.id || c.contractId || '').toLowerCase();
                    const pName = (c.projectName || c.project || c.title || '').toLowerCase();
                    const cl = (c.clientName || c.client || '').toLowerCase();
                    const stat = (c.status || '').toLowerCase();
                    return cid.includes(q) || pName.includes(q) || cl.includes(q) || stat.includes(q);
                  });
                  const apiCtrs = apiSearchResults?.contracts || [];
                  const seenCtrKeys = new Set();
                  const matchingContracts = [];
                  [...localContracts, ...apiCtrs].forEach(c => {
                    const k = (c.id || c.contractId || c.projectName || '').toLowerCase().trim();
                    if (!seenCtrKeys.has(k)) {
                      seenCtrKeys.add(k);
                      matchingContracts.push(c);
                    }
                  });

                  // 5. SPRINT TASKS
                  const localTasks = freelancerDbTasks.filter(t => {
                    const title = (t.title || t.name || '').toLowerCase();
                    const pName = (t.projectName || t.project || '').toLowerCase();
                    const stat = (t.status || '').toLowerCase();
                    return title.includes(q) || pName.includes(q) || stat.includes(q);
                  });
                  const apiTasks = apiSearchResults?.tasks || [];
                  const seenTaskKeys = new Set();
                  const matchingTasks = [];
                  [...localTasks, ...apiTasks].forEach(t => {
                    const k = (t.title || t.name || t.id || '').toLowerCase().trim();
                    if (!seenTaskKeys.has(k)) {
                      seenTaskKeys.add(k);
                      matchingTasks.push(t);
                    }
                  });

                  // 6. EARNINGS & WALLET
                  const allEarnings = [
                    ...(freelancerFinancials?.transactions || []),
                    ...(apiSearchResults?.earnings || [])
                  ];
                  const seenEarnKeys = new Set();
                  const matchingEarnings = [];
                  allEarnings.forEach(pm => {
                    const pName = (pm.project || pm.projectName || '').toLowerCase();
                    const cid = (pm.contractId || pm.contract || '').toLowerCase();
                    const txId = (pm.transactionId || pm.id || '').toLowerCase();
                    const typeStr = (pm.type || pm.paymentType || pm.type_label || pm.milestone || '').toLowerCase();
                    if (pName.includes(q) || cid.includes(q) || txId.includes(q) || typeStr.includes(q)) {
                      const k = (pm.transactionId || pm.id || `${pm.project}_${pm.amount}`).toLowerCase().trim();
                      if (!seenEarnKeys.has(k)) {
                        seenEarnKeys.add(k);
                        matchingEarnings.push(pm);
                      }
                    }
                  });

                  // 7. MESSAGES
                  const allMessages = [
                    ...(liveConversations || []),
                    ...(apiSearchResults?.messages || [])
                  ];
                  const seenMsgKeys = new Set();
                  const matchingMessages = [];
                  allMessages.forEach(msg => {
                    const cp = (msg.counterpart || msg.name || msg.username || '').toLowerCase();
                    const cpId = (msg.counterpartId || msg.email || '').toLowerCase();
                    const snip = (msg.snippet || msg.last_message || msg.content || '').toLowerCase();
                    if (cp.includes(q) || cpId.includes(q) || snip.includes(q)) {
                      const k = (msg.counterpartId || msg.username || msg.counterpart || msg.name || '').toLowerCase().trim();
                      if (k && !seenMsgKeys.has(k)) {
                        seenMsgKeys.add(k);
                        matchingMessages.push(msg);
                      }
                    }
                  });

                  const totalMatches = matchingJobs.length + matchingProposals.length + matchingAssigned.length + matchingContracts.length + matchingTasks.length + matchingEarnings.length + matchingMessages.length;

                  if (totalMatches === 0) {
                    return (
                      <p className="text-xs text-slate-600 dark:text-slate-300 font-medium text-center py-4">No matching results found for "{searchQuery}"</p>
                    );
                  }

                  return (
                    <div className="space-y-3">
                      {/* AVAILABLE JOBS GROUP */}
                      {matchingJobs.length > 0 && (
                        <div>
                          <p className="text-xs font-extrabold text-blue-600 uppercase tracking-wider mb-1 flex items-center justify-between">
                            <span>AVAILABLE JOBS</span>
                            <span className="text-[10px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded-full">{matchingJobs.length}</span>
                          </p>
                          <div className="space-y-1">
                            {matchingJobs.slice(0, 4).map(j => (
                              <div
                                key={j.id || j.title}
                                onClick={() => {
                                  setSelectedJob(j);
                                  setIsSearchOpen(false);
                                  setSearchQuery('');
                                }}
                                className="p-2 hover:bg-slate-50 rounded-xl cursor-pointer flex justify-between items-center text-xs transition-colors"
                                title="Open Job Details & Submit Proposal"
                              >
                                <div className="truncate pr-2">
                                  <p className="font-extrabold text-slate-900 truncate">{j.title}</p>
                                  <p className="text-[11px] text-slate-500 truncate">{j.client || 'Client'} • {j.budget || 'Budget TBD'}</p>
                                </div>
                                <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full shrink-0">Apply</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* ASSIGNED PROJECTS GROUP */}
                      {matchingAssigned.length > 0 && (
                        <div>
                          <p className="text-xs font-extrabold text-emerald-600 uppercase tracking-wider mb-1 flex items-center justify-between">
                            <span>ASSIGNED PROJECTS</span>
                            <span className="text-[10px] bg-emerald-50 text-emerald-600 px-1.5 py-0.5 rounded-full">{matchingAssigned.length}</span>
                          </p>
                          <div className="space-y-1">
                            {matchingAssigned.slice(0, 3).map(ap => (
                              <div
                                key={ap.id || ap.contractId}
                                onClick={() => {
                                  setActiveTab('contracts');
                                  setIsSearchOpen(false);
                                  setSearchQuery('');
                                }}
                                className="p-2 hover:bg-slate-50 rounded-xl cursor-pointer flex justify-between items-center text-xs transition-colors"
                                title="View in Contracts Tab"
                              >
                                <div className="truncate pr-2">
                                  <p className="font-extrabold text-slate-900 truncate">{ap.projectName || ap.project || ap.title}</p>
                                  <p className="text-[11px] text-slate-500 truncate">Client: {ap.clientName || ap.client || 'Enterprise'}</p>
                                </div>
                                <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full shrink-0">Active</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* SUBMITTED BIDS GROUP */}
                      {matchingProposals.length > 0 && (
                        <div>
                          <p className="text-xs font-extrabold text-indigo-600 uppercase tracking-wider mb-1 flex items-center justify-between">
                            <span>MY SUBMITTED BIDS</span>
                            <span className="text-[10px] bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded-full">{matchingProposals.length}</span>
                          </p>
                          <div className="space-y-1">
                            {matchingProposals.slice(0, 3).map(pr => (
                              <div
                                key={pr.id || pr.projectTitle}
                                onClick={() => {
                                  setActiveTab('proposals');
                                  setIsSearchOpen(false);
                                  setSearchQuery('');
                                }}
                                className="p-2 hover:bg-slate-50 rounded-xl cursor-pointer flex justify-between items-center text-xs transition-colors"
                                title="View in Proposals Tab"
                              >
                                <div className="truncate pr-2">
                                  <p className="font-extrabold text-slate-900 truncate">{pr.projectTitle || pr.project}</p>
                                  <p className="text-[11px] text-slate-500 truncate">Bid: {pr.bid || pr.bidAmount || 'N/A'} • {pr.client || 'Client'}</p>
                                </div>
                                <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full shrink-0">{pr.status || 'Pending'}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* CONTRACTS GROUP */}
                      {matchingContracts.length > 0 && (
                        <div>
                          <p className="text-xs font-extrabold text-teal-600 uppercase tracking-wider mb-1 flex items-center justify-between">
                            <span>CONTRACTS</span>
                            <span className="text-[10px] bg-teal-50 text-teal-600 px-1.5 py-0.5 rounded-full">{matchingContracts.length}</span>
                          </p>
                          <div className="space-y-1">
                            {matchingContracts.slice(0, 3).map(c => (
                              <div
                                key={c.id || c.contractId}
                                onClick={() => {
                                  setSelectedContractDetail(c);
                                  setIsSearchOpen(false);
                                  setSearchQuery('');
                                }}
                                className="p-2 hover:bg-slate-50 rounded-xl cursor-pointer flex justify-between items-center text-xs transition-colors"
                                title="Open Contract Details"
                              >
                                <div className="truncate pr-2">
                                  <p className="font-extrabold text-slate-900 truncate">{c.id || c.contractId} — {c.projectName || c.project || c.title}</p>
                                  <p className="text-[11px] text-slate-500 truncate">Client: {c.clientName || c.client || 'Client'}</p>
                                </div>
                                <span className="text-[10px] font-bold text-teal-600 bg-teal-50 px-2 py-0.5 rounded-full shrink-0">{c.status || 'Active'}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* SPRINT TASKS GROUP */}
                      {matchingTasks.length > 0 && (
                        <div>
                          <p className="text-xs font-extrabold text-violet-600 uppercase tracking-wider mb-1 flex items-center justify-between">
                            <span>SPRINT TASKS</span>
                            <span className="text-[10px] bg-violet-50 text-violet-600 px-1.5 py-0.5 rounded-full">{matchingTasks.length}</span>
                          </p>
                          <div className="space-y-1">
                            {matchingTasks.slice(0, 3).map(t => (
                              <div
                                key={t.id || t.title}
                                onClick={() => {
                                  setActiveTab('tasks');
                                  setIsSearchOpen(false);
                                  setSearchQuery('');
                                }}
                                className="p-2 hover:bg-slate-50 rounded-xl cursor-pointer flex justify-between items-center text-xs transition-colors"
                                title="Open in Sprint Workspace"
                              >
                                <div className="truncate pr-2">
                                  <p className="font-extrabold text-slate-900 truncate">{t.title || t.name}</p>
                                  <p className="text-[11px] text-slate-500 truncate">Project: {t.projectName || t.project || 'Sprint'}</p>
                                </div>
                                <span className="text-[10px] font-bold text-violet-600 bg-violet-50 px-2 py-0.5 rounded-full shrink-0">{t.status || 'To Do'}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* EARNINGS & WALLET GROUP */}
                      {matchingEarnings.length > 0 && (
                        <div>
                          <p className="text-xs font-extrabold text-amber-600 uppercase tracking-wider mb-1 flex items-center justify-between">
                            <span>EARNINGS & WALLET</span>
                            <span className="text-[10px] bg-amber-50 text-amber-600 px-1.5 py-0.5 rounded-full">{matchingEarnings.length}</span>
                          </p>
                          <div className="space-y-1">
                            {matchingEarnings.slice(0, 3).map((pm, idx) => (
                              <div
                                key={pm.transactionId || pm.id || idx}
                                onClick={() => {
                                  setActiveTab('earnings');
                                  setIsSearchOpen(false);
                                  setSearchQuery('');
                                }}
                                className="p-2 hover:bg-slate-50 rounded-xl cursor-pointer flex justify-between items-center text-xs transition-colors"
                                title="Open in Earnings & Wallet"
                              >
                                <div className="truncate pr-2">
                                  <p className="font-extrabold text-slate-900 truncate">{pm.project || pm.projectName || 'Milestone Payment'} — {pm.amount || '₹0'}</p>
                                  <p className="text-[11px] text-slate-500 truncate">{pm.type || pm.paymentType || pm.type_label || 'Milestone Release'} • Ref: {pm.contractId || pm.transactionId || pm.id || 'N/A'}</p>
                                </div>
                                <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full shrink-0">Wallet</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* MESSAGES GROUP */}
                      {matchingMessages.length > 0 && (
                        <div>
                          <p className="text-xs font-extrabold text-sky-600 uppercase tracking-wider mb-1 flex items-center justify-between">
                            <span>MESSAGES</span>
                            <span className="text-[10px] bg-sky-50 text-sky-600 px-1.5 py-0.5 rounded-full">{matchingMessages.length}</span>
                          </p>
                          <div className="space-y-1">
                            {matchingMessages.slice(0, 3).map((msg, idx) => {
                              const cpName = msg.counterpart || msg.name || msg.username || 'Chat User';
                              return (
                                <div
                                  key={msg.id || idx}
                                  onClick={() => {
                                    setActiveTab('messages');
                                    setIsSearchOpen(false);
                                    setSearchQuery('');
                                  }}
                                  className="p-2 hover:bg-slate-50 rounded-xl cursor-pointer flex justify-between items-center text-xs transition-colors"
                                  title="Open Chat in Messages"
                                >
                                  <div className="truncate pr-2">
                                    <p className="font-extrabold text-slate-900 truncate">{cpName}</p>
                                    <p className="text-[11px] text-slate-500 truncate">{msg.snippet || msg.last_message || msg.content || 'Active conversation'}</p>
                                  </div>
                                  <span className="text-[10px] font-bold text-sky-600 bg-sky-50 px-2 py-0.5 rounded-full shrink-0">Chat</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}
            </div>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-4 shrink-0">
            <button onClick={() => setActiveTab('notifications')} className="p-2 rounded-full border border-slate-200 bg-white text-slate-700 shadow-xs relative cursor-pointer hover:bg-slate-50">
              <Bell className="w-4 h-4 text-slate-700" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-blue-600 text-white font-extrabold text-xs px-1.5 min-w-[18px] h-4 rounded-full flex items-center justify-center border-2 border-white shadow-xs">
                  {unreadNotifCount}
                </span>
              )}
            </button>

            {/* Top-Right Profile Dropdown Section */}
            <div className="relative">
              <button 
                onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                className="flex items-center space-x-2 sm:space-x-3 p-1.5 rounded-xl hover:bg-slate-200/60 transition-all cursor-pointer text-left"
              >
                <div className="text-right hidden sm:block">
                  <p className="text-sm font-black text-slate-900">{userSession?.name || userSession?.username || userSession?.user_id || 'Freelancer'}</p>
                  <p className="text-xs text-[#2563eb] font-extrabold tracking-wider uppercase">{userSession?.headline || userSession?.title || userSession?.role_title || 'FREELANCER SPECIALIST'}</p>
                </div>
                <div className="w-9 h-9 rounded-full bg-[#2563eb] text-white flex items-center justify-center font-extrabold text-xs shadow-md shrink-0 overflow-hidden">
                  {headerAvatar ? (
                    <img src={headerAvatar} alt={currentFlName} className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none'; }} />
                  ) : (
                    <span>{currentFlName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'FL'}</span>
                  )}
                </div>
              </button>

              {showProfileDropdown && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200/90 py-2 z-50 animate-fadeIn">
                  <div className="px-4 py-2.5 border-b border-slate-100">
                    <p className="text-xs font-extrabold text-slate-900">{userSession?.name || userSession?.username || 'Freelancer'}</p>
                    <p className="text-xs text-slate-700 dark:text-slate-300 font-medium truncate">{userSession?.email || ''}</p>
                  </div>
                  <button
                    onClick={() => { setActiveTab('profile'); setShowProfileDropdown(false); }}
                    className="w-full flex items-center space-x-2.5 px-4 py-2 text-xs font-extrabold text-[#1e3a8a] hover:bg-blue-50 transition-colors cursor-pointer text-left"
                  >
                    <UserCircle className="w-4 h-4 text-blue-600" />
                    <span>View Profile</span>
                  </button>
                  <button
                    onClick={() => { setActiveTab('settings'); setShowProfileDropdown(false); }}
                    className="w-full flex items-center space-x-2.5 px-4 py-2 text-xs font-extrabold text-[#1e3a8a] hover:bg-blue-50 transition-colors cursor-pointer text-left"
                  >
                    <Settings className="w-4 h-4 text-blue-600" />
                    <span>Settings</span>
                  </button>
                  <div className="border-t border-slate-100 my-1"></div>
                  <button
                    onClick={() => { setShowProfileDropdown(false); setShowLogoutConfirm(true); }}
                    className="w-full flex items-center space-x-2.5 px-4 py-2 text-xs font-extrabold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer text-left"
                  >
                    <LogOut className="w-4 h-4 text-rose-600" />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* TAB 4: KANBAN SPRINT TASKS BOARD */}
        {activeTab === 'tasks' && (() => {
          const flDisplayName = userSession?.name || userSession?.user_id || userSession?.username || 'Freelancer';
          return (
            <div className="p-8 space-y-8">
              <KanbanBoard 
                role="freelancer" 
                currentUserName={flDisplayName} 
                currentUserId={userSession?.username || userSession?.user_id || userSession?.email || ''}
                initialProjectFilter={selectedSprintProjectFilter} 
                isDark={isDark} 
                onNavigateHome={() => setActiveTab('workspace')}
              />

              {/* PHASE 2 - STAGE 4: SCRUM MASTER ASSIGNED SPRINT TASKS */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">Scrum Sprint Tasks Assigned to You</h3>
                    <p className="text-xs text-slate-500 font-medium">
                      Tasks scheduled by your project&apos;s Scrum Master. Updating sprint task status notifies the Scrum Master without affecting contract escrow.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={loadFreelancerScrumTasks}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-extrabold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${flScrumTasksLoading ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>

                {flScrumTasksError ? (
                  <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                    {flScrumTasksError}
                  </div>
                ) : flScrumTasksLoading && freelancerScrumTasks.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">Loading Scrum Sprint tasks...</p>
                ) : freelancerScrumTasks.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs text-slate-500 font-semibold">
                    No Scrum sprint tasks are currently assigned to your account.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {freelancerScrumTasks.map((t) => (
                      <div
                        key={t.id}
                        className={`p-4 rounded-2xl border space-y-2.5 bg-slate-50/60 ${
                          t.status === 'Blocked' || t.is_overdue ? 'border-rose-300' : 'border-slate-200'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-50 text-indigo-700">
                              {t.sprint_name}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                t.priority === 'Critical'
                                  ? 'bg-rose-600 text-white'
                                  : t.priority === 'High'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-blue-50 text-blue-700'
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
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-slate-200/80 text-slate-800">
                            {t.status}
                          </span>
                        </div>

                        <div>
                          <h4 className="text-sm font-extrabold text-slate-900">{t.title}</h4>
                          <p className="text-[11px] font-bold text-slate-500">{t.project_title}</p>
                        </div>

                        {t.description && <p className="text-xs text-slate-600 leading-relaxed">{t.description}</p>}

                        {t.status === 'Blocked' && t.blocker_description && (
                          <p className="text-[11px] text-rose-700 bg-rose-50 p-2 rounded-xl border border-rose-200 font-semibold">
                            Blocker: {t.blocker_description}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 font-semibold pt-1">
                          <span>{t.due_date ? `Due: ${t.due_date}` : 'No due date'}</span>
                          <button
                            type="button"
                            onClick={() => handleOpenFlScrumTask(t)}
                            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-extrabold cursor-pointer"
                          >
                            Update Status / Comment
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {selectedFlScrumTask && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
                  <div className="p-6 rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto border bg-white border-slate-200 text-slate-900 shadow-2xl space-y-4 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-extrabold text-indigo-600">{selectedFlScrumTask.sprint_name} • {selectedFlScrumTask.project_title}</p>
                        <h3 className="text-base font-black text-slate-900 mt-0.5">{selectedFlScrumTask.title}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedFlScrumTask(null)}
                        className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {selectedFlScrumTask.description && (
                      <p className="text-slate-600 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                        {selectedFlScrumTask.description}
                      </p>
                    )}

                    <form onSubmit={handleUpdateFlScrumTask} className="space-y-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Task Status</label>
                        <select
                          value={flScrumStatusUpdate}
                          onChange={(e) => setFlScrumStatusUpdate(e.target.value)}
                          className="w-full p-2.5 border border-slate-200 rounded-xl font-bold bg-white"
                        >
                          {['To Do', 'In Progress', 'Under Review', 'Blocked', 'Done'].map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </div>

                      {flScrumStatusUpdate === 'Blocked' && (
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Blocker Description</label>
                          <textarea
                            rows={2}
                            value={flScrumBlockerNote}
                            onChange={(e) => setFlScrumBlockerNote(e.target.value)}
                            placeholder="Explain what is blocking progress..."
                            className="w-full p-2.5 border border-rose-200 rounded-xl font-semibold"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Progress Update / Comment (Optional)</label>
                        <textarea
                          rows={2}
                          value={flScrumComment}
                          onChange={(e) => setFlScrumComment(e.target.value)}
                          placeholder="Share progress note with your Scrum Master..."
                          className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold"
                        />
                      </div>

                      {(selectedFlScrumTask.updates || []).length > 0 && (
                        <div className="space-y-1.5 max-h-32 overflow-y-auto pt-1">
                          <p className="font-extrabold text-slate-600 uppercase text-[10px]">Recent Updates</p>
                          {selectedFlScrumTask.updates.map((u) => (
                            <div key={u.id} className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                              <span className="font-bold text-slate-500">{u.author_name}: </span>
                              <span className="text-slate-800">{u.comment}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setSelectedFlScrumTask(null)}
                          className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={flScrumSaving}
                          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-extrabold cursor-pointer disabled:opacity-60"
                        >
                          {flScrumSaving ? 'Saving...' : 'Save Update'}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* TAB: MY PROJECTS PAGE */}
        {activeTab === 'my_projects' && (
          <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto w-full animate-fadeIn">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-1">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#2563eb] border border-blue-100 flex items-center justify-center text-xl shrink-0 shadow-2xs">
                    <FolderKanban className="w-6 h-6 text-blue-600" />
                  </div>
                  <div>
                    <h2 className="editorial-page-title text-slate-900">
                      My Projects
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 font-medium">
                      View projects assigned to you along with real-time project admin verification status.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="relative w-full md:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search project title, client, or category..."
                  value={myProjectsSearchQuery}
                  onChange={(e) => setMyProjectsSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 border rounded-xl text-xs bg-slate-50/50 border-slate-200 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center space-x-2 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
                {['All', 'Active', 'In Progress', 'Completed'].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setMyProjectsFilter(tab)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                      myProjectsFilter === tab
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {/* Project Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredMyProjects.length > 0 ? (
                filteredMyProjects.map((proj) => {
                  const docStatus = (
                    proj.documentVerificationStatus ||
                    proj.verification_status ||
                    freelancerVerificationInfo?.verification_status ||
                    (freelancerVerificationInfo?.verified ? 'Approved' : 'Pending Verification')
                  ).toLowerCase().trim();

                  const isDocApproved = docStatus === 'approved' || (freelancerVerificationInfo?.verified === true && docStatus !== 'rejected');
                  const isDocRejected = docStatus === 'rejected' || freelancerVerificationInfo?.verification_status === 'Rejected';

                  return (
                    <div
                      key={proj.id}
                      className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs hover:shadow-md hover:border-blue-200 transition-all space-y-4 flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        {/* Top Row: Category & Verification Status */}
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="px-3 py-1 bg-blue-50 text-blue-700 font-extrabold text-[11px] rounded-full border border-blue-100">
                            {proj.category}
                          </span>

                          {/* Admin Project Document Verification Badge */}
                          {isDocApproved ? (
                            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200" title="Identity and document verified by admin">
                              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Document Verified by Admin</span>
                            </span>
                          ) : isDocRejected ? (
                            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-rose-50 text-rose-700 border border-rose-200" title={`Document verification rejected by admin. ${proj.rejectionReason || freelancerVerificationInfo?.verification_rejection_reason || ''}`}>
                              <XCircle className="w-3.5 h-3.5 text-rose-600" />
                              <span>Document Verification Rejected</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-amber-50 text-amber-700 border border-amber-200" title="Document verification pending admin review">
                              <Clock className="w-3.5 h-3.5 text-amber-600" />
                              <span>Document Verification Pending</span>
                            </span>
                          )}
                        </div>

                        {/* Title & Client info */}
                        <div>
                          <h3 className="text-lg font-black text-slate-900 line-clamp-1">{proj.title}</h3>
                          <p className="text-xs text-slate-500 font-medium mt-0.5">
                            Client: <span className="font-extrabold text-slate-700">{proj.client}</span> ({proj.clientEmail})
                          </p>
                        </div>

                        {/* Description overview */}
                        <p className="text-xs text-slate-600 font-medium line-clamp-2 leading-relaxed bg-slate-50/70 p-3 rounded-2xl border border-slate-100">
                          {proj.description}
                        </p>

                        {/* Financials & Timeline Metadata */}
                        <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                          <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                            <span className="text-[10px] uppercase font-extrabold text-slate-400 block">Agreed Budget</span>
                            <span className="font-black text-[#2563eb] text-sm">{formatCurrency(proj.agreedAmount || proj.agreed_amount || proj.agreedBudget || proj.budget)}</span>
                          </div>
                          <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                            <span className="text-[10px] uppercase font-extrabold text-slate-400 block">Target Deadline</span>
                            <span className="font-extrabold text-slate-800">{proj.deadline}</span>
                          </div>
                        </div>

                        {/* CURRENT PROJECT STATUS & SPRINT TASK PROGRESS SECTION */}
                        {(() => {
                          const pApproval = (proj.approvalStatus || proj.approval_status || 'Approved').toLowerCase().trim();
                          const pStatus = (proj.status || 'In Progress').toLowerCase().trim();

                          let statusLabel = 'In Progress';
                          let badgeStyle = 'bg-blue-50 text-blue-700 border-blue-200';
                          let dotColor = 'bg-blue-500';

                          if (pApproval === 'pending' || pApproval === 'pending review') {
                            statusLabel = 'Pending Admin Approval';
                            badgeStyle = 'bg-amber-50 text-amber-800 border-amber-200';
                            dotColor = 'bg-amber-500';
                          } else if (pApproval === 'rejected' || pStatus === 'rejected') {
                            statusLabel = 'Rejected';
                            badgeStyle = 'bg-rose-50 text-rose-700 border-rose-200';
                            dotColor = 'bg-rose-500';
                          } else if (pStatus === 'completed') {
                            statusLabel = 'Completed';
                            badgeStyle = 'bg-emerald-50 text-emerald-800 border-emerald-200';
                            dotColor = 'bg-emerald-500';
                          } else if (pStatus === 'open' || pStatus === 'open for bids') {
                            statusLabel = 'Open for Bids';
                            badgeStyle = 'bg-sky-50 text-sky-800 border-sky-200';
                            dotColor = 'bg-sky-500';
                          } else if (pStatus === 'hiring') {
                            statusLabel = 'Hiring';
                            badgeStyle = 'bg-indigo-50 text-indigo-800 border-indigo-200';
                            dotColor = 'bg-indigo-500';
                          }

                          // Calculate real sprint task progress from database tasks
                          const pTasks = (freelancerDbTasks || []).filter(t => {
                            const tProjId = String(t.project_id || t.projectId || t.project || '').toLowerCase().replace('proj_', '').trim();
                            const tProjTitle = String(t.project || t.projectName || t.projectTitle || t.project_title || '').toLowerCase().trim();
                            const pId = String(proj.id || '').toLowerCase().replace('proj_', '').trim();
                            const pTitle = String(proj.title || '').toLowerCase().trim();

                            return (
                              (tProjId && (tProjId === pId || tProjId.includes(pId))) ||
                              (tProjTitle && (tProjTitle === pTitle || pTitle.includes(tProjTitle))) ||
                              (t.contractId && proj.contractId && String(t.contractId).toLowerCase() === String(proj.contractId).toLowerCase())
                            );
                          });

                          let completedTasks = 0;
                          let inProgressTasks = 0;
                          let pendingTasks = 0;
                          let sumPct = 0;

                          pTasks.forEach(t => {
                            const st = (t.status || '').toLowerCase().replace('_', ' ').replace('-', ' ').trim();
                            if (st === 'done' || st === 'completed' || st === 'approved') {
                              completedTasks++;
                              sumPct += 100;
                            } else if (st === 'under review' || st === 'in review' || st === 'review') {
                              inProgressTasks++;
                              sumPct += 60;
                            } else if (st === 'in progress' || st === 'doing') {
                              inProgressTasks++;
                              sumPct += 30;
                            } else {
                              pendingTasks++;
                              sumPct += 0;
                            }
                          });

                          const totalTasks = pTasks.length;
                          let completionPct = 0;
                          if (totalTasks > 0) {
                            completionPct = Math.round(sumPct / totalTasks);
                          } else if (typeof proj.progress === 'number' && proj.progress > 0) {
                            completionPct = proj.progress;
                          } else {
                            completionPct = pStatus === 'completed' ? 100 : (pStatus === 'in progress' ? 15 : 0);
                          }

                          return (
                            <div className="space-y-3 pt-1">
                              <div>
                                <span className="text-slate-500 uppercase text-[10px] font-extrabold tracking-wider block mb-1">
                                  CURRENT PROJECT STATUS
                                </span>
                                <div className={`p-2.5 rounded-xl border flex items-center justify-between text-xs font-black ${badgeStyle}`}>
                                  <div className="flex items-center space-x-2">
                                    <span className={`w-2 h-2 rounded-full ${dotColor} ${statusLabel === 'In Progress' ? 'animate-pulse' : ''}`} />
                                    <span className="font-extrabold">{statusLabel}</span>
                                  </div>
                                  <span className="text-[10px] uppercase tracking-wider font-extrabold opacity-75">
                                    {proj.contractId || `Ref #${proj.id}`}
                                  </span>
                                </div>
                              </div>

                              {/* SPRINT TASK PROGRESS SECTION */}
                              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                                <div className="flex items-center justify-between text-xs font-bold">
                                  <span className="text-slate-500 uppercase text-[10px] tracking-wider font-extrabold">SPRINT TASK PROGRESS</span>
                                  <span className="text-blue-600 font-extrabold">{completionPct}%</span>
                                </div>
                                <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                                  <div 
                                    className="bg-blue-600 h-full rounded-full transition-all duration-500" 
                                    style={{ width: `${Math.max(5, Math.min(100, completionPct))}%` }} 
                                  />
                                </div>
                                <div className="text-[11px] font-semibold text-slate-500 flex items-center justify-between pt-0.5">
                                  <span>Tasks: <strong className="text-slate-700">{completedTasks} Completed</strong> • <strong className="text-blue-600">{inProgressTasks} In Progress</strong> • <strong className="text-slate-600">{pendingTasks} Pending</strong></span>
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </div>

                      {/* Card Footer Actions */}
                      <div className="flex items-center justify-between pt-4 border-t border-slate-100 mt-2">
                        <div className="text-[11px] font-bold text-slate-400">
                          Ref: <span className="text-blue-600 font-extrabold">{proj.contractId}</span>
                        </div>
                        <button
                          onClick={() => setSelectedMyProjectDetail(proj)}
                          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-extrabold cursor-pointer flex items-center space-x-1.5 transition-all shadow-xs"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Details</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="col-span-full bg-white rounded-3xl p-12 text-center border border-dashed border-slate-300 space-y-3">
                  <FolderKanban className="w-12 h-12 text-slate-300 mx-auto" />
                  <h3 className="font-extrabold text-lg text-slate-800">No Projects Found</h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    No assigned projects match your search or filter criteria. Projects accepted from client contracts will appear here.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: BROWSE JOBS FEED */}
        {activeTab === 'jobs' && (
          <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto w-full">
            
            {/* Header Title Section with Right Illustration Banner */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-1">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#2563eb] border border-blue-100/90 flex items-center justify-center text-xl shrink-0 shadow-2xs">
                    💼
                  </div>
                  <div>
                    <h2 className="editorial-page-title text-slate-900">
                      Marketplace Jobs Feed
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 font-medium">
                      Discover active client project postings matched to your AI skills profile.
                    </p>
                  </div>
                </div>
              </div>

              {/* Right Illustrative Card Banner */}
              <div className="hidden lg:flex items-center space-x-4 bg-gradient-to-r from-blue-50/80 via-indigo-50/60 to-blue-50/80 border border-blue-100/80 rounded-2xl p-3.5 px-6 shadow-2xs">
                <div className="text-right">
                  <p className="text-xs font-black text-blue-900">Find Projects • Build Your Skills</p>
                  <p className="text-[11px] font-bold text-blue-600">Grow Your Career</p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-[#2563eb] text-white flex items-center justify-center text-xl shadow-xs">
                  🔍
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {jobs.length === 0 ? (
                <div className="bg-white rounded-3xl p-10 sm:p-14 text-center border border-slate-200/80 shadow-xs">
                  <div className="border border-dashed border-slate-200 rounded-3xl p-10 sm:p-14 max-w-4xl mx-auto space-y-4 bg-slate-50/40">
                    <div className="w-20 h-20 rounded-full bg-blue-50 text-[#2563eb] border border-blue-100 flex items-center justify-center mx-auto text-3xl shadow-xs">
                      💼
                    </div>
                    <h3 className="font-black text-xl text-slate-900 tracking-tight">
                      No Active Job Postings
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto font-medium leading-relaxed">
                      There are currently no open client projects in the marketplace. When clients post new projects, they will appear here in real-time.
                    </p>
                  </div>
                </div>
              ) : (
                jobs.map(job => (
                  <div key={job.id} className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4 hover:border-slate-300 transition-all">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div>
                        <h4 className="font-black text-lg text-slate-900">{job.title}</h4>
                        <p className="text-xs text-slate-500 font-medium mt-0.5">{job.client} • {job.posted || job.postedDate}</p>
                      </div>
                      <span className="bg-blue-50 text-[#2563eb] font-black text-xs px-3.5 py-1 rounded-xl border border-blue-200/80 shrink-0 self-start sm:self-auto">{job.budget}</span>
                    </div>

                    <p className="text-xs text-slate-700 leading-relaxed font-medium">{job.description}</p>

                    {/* Attached Document or Architecture Image */}
                    {job.attachedFile && (
                      <div className="p-3.5 rounded-2xl border border-blue-200/80 bg-blue-50/80 text-blue-950 flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 rounded-xl bg-blue-100 text-[#2563eb] flex items-center justify-center shrink-0">
                            {job.attachedFile.isImage ? <ImageIcon className="w-5 h-5 text-[#2563eb]" /> : <FileText className="w-5 h-5 text-[#2563eb]" />}
                          </div>
                          <div>
                            <p className="font-bold text-xs">{job.attachedFile.name}</p>
                            <p className="text-xs text-slate-500 font-medium">{job.attachedFile.size || 'Attached File'} • Client Technical Attachment</p>
                          </div>
                        </div>
                        <button
                          onClick={() => handleOpenProjectDocPreview(job)}
                          className="px-3.5 py-1.5 bg-[#2563eb] hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-2xs cursor-pointer flex items-center space-x-1 transition-all"
                        >
                          {job.attachedFile.isImage ? <Search className="w-3.5 h-3.5 mr-1" /> : <FileText className="w-3.5 h-3.5 mr-1" />}
                          <span>{job.attachedFile.isImage ? 'View Diagram' : 'View Project PDF'}</span>
                        </button>
                      </div>
                    )}

                    {job.abstract && (
                      <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 text-xs leading-relaxed">
                        <div className="flex items-center space-x-1.5 mb-1 text-blue-600 font-extrabold text-xs uppercase tracking-wider">
                          <LinkIcon className="w-3.5 h-3.5" />
                          <span>Technical Notes & GitHub Link:</span>
                        </div>
                        <p className="whitespace-pre-line text-xs font-mono bg-white p-2.5 rounded-xl border border-slate-200 text-slate-800">{job.abstract}</p>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-100">
                      <div className="flex flex-wrap gap-1.5">
                        {(Array.isArray(job.skills) ? job.skills : typeof job.skills === 'string' ? job.skills.split(',').map(s => s.trim()) : []).map((s, i) => (
                          <span key={i} className="text-xs bg-slate-100 text-slate-800 border border-slate-200/80 px-2.5 py-0.5 rounded-md font-bold">{s}</span>
                        ))}
                      </div>
                      <div className="flex items-center space-x-2.5 shrink-0 self-end sm:self-auto">
                        {job.attachedFile && (job.attachedFile.url || job.attachedFile.name) && (
                          <button
                            onClick={() => handleOpenProjectDocPreview(job)}
                            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300/80 rounded-xl text-xs font-extrabold shadow-2xs cursor-pointer flex items-center space-x-1.5 transition-all"
                            title={`Open ${job.attachedFile.name || 'Project Document'}`}
                          >
                            <FileText className="w-3.5 h-3.5 text-blue-600" />
                            <span>{job.attachedFile.isImage ? 'View Diagram' : 'View Project PDF'}</span>
                          </button>
                        )}
                        <button 
                          onClick={() => { setSelectedJob(job); setShowBidModal(true); }}
                          className="px-4 py-2.5 bg-[#2563eb] hover:bg-blue-700 text-white rounded-xl text-xs font-extrabold shadow-2xs cursor-pointer flex items-center space-x-1.5 transition-all"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Submit Proposal / Bid</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 3: SUBMITTED BIDS / PROPOSALS */}
        {activeTab === 'proposals' && (() => {
          const currentFlId = (userSession?.user_id || userSession?.username || userSession?.email || '').toLowerCase().trim();
          const currentFlName = (userSession?.name || '').toLowerCase().trim();

          const myProposals = (!currentFlId && !currentFlName) ? [] : (proposals || []).filter(pr => {
            const fid = (pr.user_id || pr.freelancer_id || '').toLowerCase().trim();
            const fname = (pr.freelancer || pr.freelancerName || '').toLowerCase().trim();
            return (currentFlId && (fid === currentFlId || fname === currentFlId || fname.includes(currentFlId))) ||
                   (currentFlName && (fname === currentFlName || fname.includes(currentFlName)));
          });

          const combinedContractsList = freelancerDbContracts || [];

          return (
            <div className="p-4 sm:p-6 lg:p-8 space-y-6">

              {/* Header Banner Section */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-blue-50/80 via-indigo-50/30 to-white p-6 rounded-3xl border border-blue-100/80 shadow-xs">
                <div>
                  <h2 className="editorial-page-title text-slate-900 flex items-center gap-2.5">
                    <span>My Submitted Proposals & Contracts</span>
                  </h2>
                  <p className="text-xs text-slate-600 mt-1 font-medium">
                    Track real-time client acceptance status, proposal bids, and milestone sprint triggers.
                  </p>
                </div>
                <div className="hidden lg:flex items-center space-x-2 bg-white px-4 py-2.5 rounded-2xl border border-blue-100 shadow-2xs shrink-0">
                  <Zap className="w-4 h-4 text-blue-600 shrink-0" />
                  <span className="text-xs font-bold text-slate-700">Track Proposals • Get Hired • Build Career</span>
                </div>
              </div>

              {/* Proposals List */}
              {myProposals.length > 0 ? (
                <div className="space-y-5">
                  {myProposals.map(pr => {
                    const prTitle = (pr.project || pr.projectTitle || '').toLowerCase().trim();

                    // Strictly check if a valid contract/assignment exists for THIS authenticated freelancer
                    const hasValidAssignment = combinedContractsList.some(c => {
                      const cProj = (c.projectName || c.project || '').toLowerCase().trim();
                      const cFl = (c.freelancerName || c.freelancer || c.freelancerId || c.freelancer_id || '').toLowerCase().trim();
                      const isProjMatch = cProj && prTitle && (cProj === prTitle || cProj.includes(prTitle) || prTitle.includes(cProj));
                      const isFlMatch = cFl && (
                        (currentFlId && (cFl === currentFlId || cFl.includes(currentFlId))) ||
                        (currentFlName && (cFl === currentFlName || cFl.includes(currentFlName)))
                      );
                      return isProjMatch && isFlMatch;
                    });

                    // Real Status Determination: Genuine assignment takes precedence
                    const isGenuinelyAcceptedAndAssigned = hasValidAssignment;

                    return (
                      <div key={pr.id} className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-xs space-y-5 transition-all hover:shadow-md">
                        {/* Top Section */}
                        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                          <div className="flex items-start space-x-3.5">
                            <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-100 text-[#2563eb] flex items-center justify-center shrink-0 shadow-2xs mt-0.5">
                              <FileText className="w-5 h-5" />
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-2.5">
                                <h4 className="font-extrabold text-base text-slate-900 leading-snug">
                                  {pr.project || pr.projectTitle}
                                </h4>
                                {isGenuinelyAcceptedAndAssigned ? (
                                  <span className="px-3 py-1 rounded-full text-[11px] font-extrabold uppercase flex items-center bg-emerald-100/90 text-emerald-700 border border-emerald-300/60 shrink-0">
                                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                                    <span>Contract Accepted / Hired</span>
                                  </span>
                                ) : pr.status === 'Rejected' ? (
                                  <span className="px-3 py-1 rounded-full text-[11px] font-extrabold uppercase flex items-center bg-rose-100/90 text-rose-700 border border-rose-300/60 shrink-0">
                                    <X className="w-3.5 h-3.5 mr-1" />
                                    <span>Rejected</span>
                                  </span>
                                ) : (
                                  <span className="px-3 py-1 rounded-full text-[11px] font-extrabold uppercase flex items-center bg-amber-100/90 text-amber-800 border border-amber-300/60 shrink-0">
                                    <Clock className="w-3.5 h-3.5 mr-1" />
                                    <span>Submitted / Under Review</span>
                                  </span>
                                )}
                              </div>

                              {/* Metadata Row */}
                              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600 mt-2">
                                <span className="flex items-center gap-1">
                                  <Building2 className="w-3.5 h-3.5 text-slate-400" />
                                  <span>Client: <strong className="font-extrabold text-slate-900">{pr.client}</strong></span>
                                </span>
                                <span className="text-slate-300">•</span>
                                <span className="flex items-center gap-1">
                                  <Briefcase className="w-3.5 h-3.5 text-blue-500" />
                                  <span>Bid: <strong className="font-extrabold text-blue-600">{String(pr.bid || pr.bidAmount || '').replace(/\$/g, '₹')}</strong></span>
                                </span>
                                <span className="text-slate-300">•</span>
                                <span className="flex items-center gap-1">
                                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                                  <span>Timeline: <strong className="font-extrabold text-slate-800">{pr.delivery || pr.deliveryTime}</strong></span>
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Status Card Badge */}
                          <div className="shrink-0">
                            {isGenuinelyAcceptedAndAssigned ? (
                              <div className="px-4 py-2 bg-emerald-50/90 border border-emerald-200/90 rounded-2xl flex items-center space-x-2 text-emerald-800">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                                <span className="text-xs font-extrabold">Status: Active Contract</span>
                              </div>
                            ) : (
                              <div className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-2xl flex items-center space-x-2 text-slate-600">
                                <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                                <span className="text-xs font-bold">Status: Pending Review</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Proposal Cover Letter / Description */}
                        {pr.coverLetter && (
                          <div className="bg-blue-50/40 border border-blue-100/70 rounded-2xl p-4 text-xs font-medium text-slate-700 leading-relaxed">
                            <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600/80 mb-1">Submitted Cover Letter / Proposal Details</div>
                            "{pr.coverLetter}"
                          </div>
                        )}

                        {/* Bottom Action Footer */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
                          <div className="flex items-center text-xs font-semibold text-slate-500">
                            <Calendar className="w-3.5 h-3.5 mr-1.5 text-slate-400" />
                            <span>Submitted on <strong className="text-slate-700">{pr.date}</strong></span>
                          </div>

                          <div>
                            {isGenuinelyAcceptedAndAssigned ? (
                              <button
                                onClick={() => handleViewSprintTask(pr)}
                                className="px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-extrabold shadow-xs transition-all cursor-pointer flex items-center space-x-2"
                              >
                                <Kanban className="w-4 h-4" />
                                <span>View Sprint Task Board</span>
                                <ArrowRight className="w-3.5 h-3.5 ml-0.5" />
                              </button>
                            ) : (
                              <span className="text-xs font-bold text-slate-500 flex items-center space-x-1.5 py-1">
                                <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span>Awaiting Client Decision</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-16 bg-white rounded-3xl border border-slate-200/80 p-8 shadow-2xs">
                  <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  <h3 className="text-base font-bold text-slate-800">No Proposals Submitted Yet</h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
                    Explore open projects in the marketplace jobs feed and submit your first proposal to get started.
                  </p>
                </div>
              )}
            </div>
          );
        })()}



        {/* TAB 2: FREELANCER PROFILE & SKILLS PORTFOLIO */}
        {activeTab === 'profile' && (
          <FreelancerProfileView
            userSession={userSession}
            initialFreelancerData={myProfileData}
            reviews={reviews}
            viewMode="freelancer"
            isDark={isDark}
            showToast={(msg, type = 'info') => setToast({ message: msg, type })}
            onNavigateHome={() => setActiveTab('workspace')}
          />
        )}

        {/* WORKSPACE OVERVIEW TAB */}
        {(!['jobs', 'proposals', 'tasks', 'earnings', 'contracts', 'reviews', 'profile', 'messages', 'notifications', 'settings', 'my_projects', 'kyc', 'identity_verification', 'identity-verification', 'meetings'].includes(activeTab)) && (() => {
          const {
            assignedProjects,
            totalTasksCount,
            doneTasksCount,
            inProgressCount,
            pendingCount,
            overallProgressPercent,
            walletBalanceStr,
            lifetimeEarningsStr,
            activeContractsStr,
            completedProjectsCount
          } = (() => {
            const currentFlId = (userSession?.user_id || userSession?.username || userSession?.email || '').toLowerCase().trim();
            const currentFlName = (userSession?.name || '').toLowerCase().trim();
            const isDemo = currentFlId === 'demo_freelancer';

            let myTasks = [];
            if (Array.isArray(freelancerDbTasks) && freelancerDbTasks.length > 0) {
              myTasks = freelancerDbTasks;
            } else {
              let kanbanTasks = [];
              try {
                const savedTasks = localStorage.getItem(`freematch_user_${currentFlId}_tasks`);
                if (savedTasks) kanbanTasks = JSON.parse(savedTasks);
              } catch (e) {}

              if ((!Array.isArray(kanbanTasks) || kanbanTasks.length === 0) && isDemo) {
                kanbanTasks = [
                  { id: 't1', title: 'Setup PyTorch Model Training Cluster', status: 'To Do', assignee: 'Alex Mercer', project: 'AI Automated Test Pipeline', client: 'Haines JP', deadline: calculateProjectDeadline('Sep 8, 2026', '1 Month') }
                ];
              } else if (!Array.isArray(kanbanTasks)) {
                kanbanTasks = [];
              }

              myTasks = isDemo ? kanbanTasks : kanbanTasks.filter(t => {
                const a = (t.assignee || '').toLowerCase();
                return a && (
                  (currentFlId && (a === currentFlId || a.includes(currentFlId) || currentFlId.includes(a))) ||
                  (currentFlName && (a === currentFlName || a.includes(currentFlName) || currentFlName.includes(a)))
                );
              });
            }

            // Build assigned projects from active contracts and actual tasks
            const activeContracts = (freelancerDbContracts || []).filter(c => {
              const st = (c.status || '').toLowerCase().trim();
              return st === 'active' || st === 'in progress' || st === 'pending';
            });

            const projectMap = {};
            activeContracts.forEach(c => {
              const pName = c.projectName || c.project || 'Assigned Project';
              const pStart = c.startDate || c.postedDate || c.created_at || 'Sep 8, 2026';
              const pDur = c.duration || '1 Month';
              const cAmt = c.agreedAmount || c.agreed_amount || c.amount || '0';
              projectMap[pName] = {
                name: pName,
                client: c.clientName || c.client || 'Enterprise Client',
                deadline: c.deadline || c.endDate || calculateProjectDeadline(pStart, pDur),
                budget: cAmt,
                agreedAmount: cAmt,
                agreed_amount: cAmt,
                total: 0,
                done: 0,
                inProgress: 0,
                underReview: 0,
                pending: 0
              };
            });

            myTasks.forEach(t => {
              const projName = t.project || t.projectTitle || 'AI Project';
              if (!projectMap[projName]) {
                if (isDemo || activeContracts.length === 0) {
                  const tStart = t.startDate || t.postedDate || 'Sep 8, 2026';
                  const tDur = t.duration || '1 Month';
                  projectMap[projName] = {
                    name: projName,
                    client: t.client || t.clientName || 'Enterprise Client',
                    deadline: t.deadline || t.due || calculateProjectDeadline(tStart, tDur),
                    total: 0,
                    done: 0,
                    inProgress: 0,
                    underReview: 0,
                    pending: 0
                  };
                }
              }
              if (projectMap[projName]) {
                projectMap[projName].total += 1;
                if (t.status === 'Done' || t.status === 'Completed') projectMap[projName].done += 1;
                else if (t.status === 'Under Review') projectMap[projName].underReview += 1;
                else if (t.status === 'In Progress') projectMap[projName].inProgress += 1;
                else projectMap[projName].pending += 1;
              }
            });

            let projList = Object.values(projectMap).map(p => {
              const weightedScore = (p.done * 100) + (p.underReview * 60) + (p.inProgress * 30);
              return {
                ...p,
                progress: p.total > 0 ? Math.round(weightedScore / p.total) : 0
              };
            });

            if (!isDemo && activeContracts.length === 0 && myTasks.length === 0) {
              projList = [];
            }

            const tot = myTasks.length;
            const dn = myTasks.filter(t => t.status === 'Done' || t.status === 'Completed').length;
            const ur = myTasks.filter(t => t.status === 'Under Review').length;
            const inp = myTasks.filter(t => t.status === 'In Progress').length;
            const pnd = tot - dn - ur - inp;

            const totalWeighted = (dn * 100) + (ur * 60) + (inp * 30);
            const overallPct = tot > 0 ? Math.round(totalWeighted / tot) : 0;

            const fin = calculateFreelancerFinancials({
              userSession,
              contracts: freelancerDbContracts || [],
              apiFinancials: freelancerFinancials
            });

            return {
              assignedProjects: projList,
              totalTasksCount: tot,
              doneTasksCount: dn,
              inProgressCount: inp,
              pendingCount: pnd >= 0 ? pnd : 0,
              overallProgressPercent: overallPct,
              walletBalanceStr: fin.availableBalanceStr,
              lifetimeEarningsStr: fin.lifetimeEarningsStr,
              activeContractsStr: fin.activeContractsCount,
              completedProjectsCount: fin.completedProjectsCount
            };
          })();

          return (
            <div className="p-4 sm:p-6 lg:p-8 space-y-8">
              
              {/* PAGE HEADER */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="editorial-page-title text-slate-900">Freelancer Work & Earnings Workspace</h2>
                  <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
                    Track your active projects, earnings, and current work progress.
                  </p>
                </div>

                {/* Right Side Illustration Card Banner */}
                <div className="hidden lg:flex items-center space-x-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-2xl p-3 px-5 shadow-2xs">
                  <div className="text-right">
                    <p className="text-xs font-black text-blue-900">Build Skills • Earn Opportunities</p>
                    <p className="text-[11px] font-bold text-blue-600">Grow Your Freelance Career</p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#2563eb] text-white flex items-center justify-center text-lg shadow-xs">
                    💻
                  </div>
                </div>
              </div>

              {/* 4 PRIMARY SUMMARY CARDS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Card 1: Wallet Balance */}
                <div 
                  onClick={() => setActiveTab('earnings')}
                  className="bg-emerald-50/50 border border-emerald-100/90 rounded-2xl p-5 shadow-2xs hover:shadow-xs transition-all cursor-pointer flex items-start justify-between"
                >
                  <div className="space-y-1">
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 mb-3 shadow-2xs">
                      <Wallet className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-extrabold text-emerald-700 uppercase tracking-wider">AVAILABLE WALLET BALANCE</p>
                    <p className="text-3xl font-black text-slate-900 tracking-tight">{walletBalanceStr}</p>
                    <p className="text-xs text-slate-500 font-medium">Ready for withdrawal</p>
                  </div>
                  <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-xs font-black shrink-0">
                    &rarr;
                  </div>
                </div>

                {/* Card 2: Lifetime Earnings */}
                <div 
                  onClick={() => setActiveTab('earnings')}
                  className="bg-blue-50/50 border border-blue-100/90 rounded-2xl p-5 shadow-2xs hover:shadow-xs transition-all cursor-pointer flex items-start justify-between"
                >
                  <div className="space-y-1">
                    <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0 mb-3 shadow-2xs">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-extrabold text-blue-700 uppercase tracking-wider">LIFETIME EARNINGS</p>
                    <p className="text-3xl font-black text-slate-900 tracking-tight">{lifetimeEarningsStr}</p>
                    <p className="text-xs text-slate-500 font-medium">Across {completedProjectsCount} completed projects</p>
                  </div>
                  <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-black shrink-0">
                    &rarr;
                  </div>
                </div>

                {/* Card 3: Active Contracts */}
                <div 
                  onClick={() => setActiveTab('contracts')}
                  className="bg-purple-50/50 border border-purple-100/90 rounded-2xl p-5 shadow-2xs hover:shadow-xs transition-all cursor-pointer flex items-start justify-between"
                >
                  <div className="space-y-1">
                    <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center shrink-0 mb-3 shadow-2xs">
                      <FileText className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-extrabold text-purple-700 uppercase tracking-wider">ACTIVE CONTRACTS</p>
                    <p className="text-3xl font-black text-slate-900 tracking-tight">{activeContractsStr}</p>
                    <p className="text-xs text-slate-500 font-medium">Ongoing Sprints</p>
                  </div>
                  <div className="w-7 h-7 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-xs font-black shrink-0">
                    &rarr;
                  </div>
                </div>

                {/* Card 4: Client Rating */}
                <div 
                  onClick={() => { setActiveTab('reviews'); setMobileSidebarOpen(false); }} 
                  className="bg-amber-50/40 border border-amber-100/90 rounded-2xl p-5 shadow-2xs hover:shadow-xs transition-all cursor-pointer flex items-start justify-between"
                >
                  <div className="space-y-1 w-full">
                    <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-500 flex items-center justify-center shrink-0 mb-3 shadow-2xs">
                      <Star className="w-5 h-5 fill-amber-500" />
                    </div>
                    <p className="text-xs font-extrabold text-amber-700 uppercase tracking-wider">CLIENT RATING</p>
                    <p className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                      {reviewStats.hasReviews ? `⭐ ${reviewStats.avgRatingStr}` : 'No ratings yet'}
                    </p>
                    <div className="flex items-center justify-between text-xs pt-1 w-full">
                      <span className="text-slate-500 font-medium">
                        {reviewStats.subtitle}
                      </span>
                      <span 
                        onClick={(e) => { e.stopPropagation(); setActiveTab('reviews'); }} 
                        className="font-extrabold text-amber-700 hover:underline cursor-pointer shrink-0 ml-2"
                      >
                        View Reviews &rarr;
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* ASSIGNED PROJECTS & WORK SUMMARY ROW (2/3 + 1/3) */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* MY ASSIGNED PROJECTS (2 COLS) */}
                <div className="lg:col-span-2 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                      <span className="text-base">💼</span>
                      <span>MY ASSIGNED PROJECTS</span>
                    </h3>
                    <span className="text-xs font-extrabold bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full border border-emerald-200">
                      {assignedProjects.length} Active
                    </span>
                  </div>

                  {assignedProjects.length > 0 ? (
                    <div className="space-y-4">
                      {assignedProjects.map(proj => (
                        <div 
                          key={proj.name} 
                          onClick={() => {
                            if (proj.name) setSelectedSprintProjectFilter(proj.name);
                            setActiveTab('tasks');
                          }}
                          className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4 hover:border-slate-300 transition-all cursor-pointer"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                            <div className="space-y-1 min-w-0 flex-1">
                              <h4 className="font-black text-lg sm:text-xl text-slate-900 tracking-tight leading-snug">
                                {proj.name}
                              </h4>
                              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 font-medium pt-0.5">
                                <span className="flex items-center space-x-1">
                                  <span>👤</span>
                                  <span>Client: <strong className="font-extrabold text-slate-900">{proj.client}</strong></span>
                                </span>
                                <span>•</span>
                                <span className="flex items-center space-x-1">
                                  <span>📅</span>
                                  <span>Deadline: <strong className="font-extrabold text-slate-900">{proj.deadline}</strong></span>
                                </span>
                              </div>
                            </div>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (proj.name) setSelectedSprintProjectFilter(proj.name);
                                setActiveTab('tasks');
                              }}
                              className="px-4 py-2.5 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-xs flex items-center justify-center space-x-1.5 shrink-0 cursor-pointer"
                            >
                              <span>View Tasks &rarr;</span>
                            </button>
                          </div>

                          {/* Progress Bar & Status breakdown */}
                          <div className="space-y-2 pt-3 border-t border-slate-100">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-slate-600">Sprint Progress</span>
                              <span className="font-black text-emerald-600 text-sm">{proj.progress}%</span>
                            </div>
                            <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                              <div 
                                className="h-full bg-emerald-500 rounded-full transition-all duration-500" 
                                style={{ width: `${proj.progress}%` }} 
                              />
                            </div>

                            <div className="flex items-center gap-4 pt-1 text-xs text-slate-500 font-medium">
                              <span>✓ <strong className="font-black text-slate-900">{proj.done}</strong> Done</span>
                              <span>•</span>
                              <span>⚡ <strong className="font-black text-slate-900">{proj.inProgress}</strong> In Progress</span>
                              <span>•</span>
                              <span>🕒 <strong className="font-black text-slate-900">{proj.pending}</strong> Pending</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="bg-white rounded-3xl p-10 text-center border border-slate-200/80 shadow-xs space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto text-xl font-bold">
                        📁
                      </div>
                      <h4 className="font-extrabold text-slate-900 text-base">No Assigned Projects Yet</h4>
                      <p className="text-xs text-slate-500 max-w-sm mx-auto font-medium">
                        When a client accepts your bid or assigns a project to you, your active sprint projects will appear here.
                      </p>
                    </div>
                  )}
                </div>

                {/* MY WORK SUMMARY (1 COL) */}
                <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-5 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b pb-3 border-slate-100">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                        <span>📊</span>
                        <span>MY WORK SUMMARY</span>
                      </h3>
                      <span className="text-xs font-extrabold text-slate-500">
                        {totalTasksCount} Tasks
                      </span>
                    </div>

                    {/* 3 Stat Boxes Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center text-xs font-bold">
                      <div className="p-3 rounded-2xl bg-emerald-50/70 text-emerald-700 border border-emerald-200/80 space-y-1">
                        <div className="text-xs text-emerald-600">✓</div>
                        <div className="text-lg font-black text-slate-900">{doneTasksCount}</div>
                        <div className="text-[10px] uppercase font-extrabold tracking-wider text-emerald-700">COMPLETED</div>
                      </div>

                      <div className="p-3 rounded-2xl bg-blue-50/70 text-blue-700 border border-blue-200/80 space-y-1">
                        <div className="text-xs text-blue-600">⌛</div>
                        <div className="text-lg font-black text-slate-900">{inProgressCount}</div>
                        <div className="text-[10px] uppercase font-extrabold tracking-wider text-blue-700">IN PROGRESS</div>
                      </div>

                      <div className="p-3 rounded-2xl bg-slate-50 text-slate-700 border border-slate-200/80 space-y-1">
                        <div className="text-xs text-slate-500">🕒</div>
                        <div className="text-lg font-black text-slate-900">{pendingCount}</div>
                        <div className="text-[10px] uppercase font-extrabold tracking-wider text-slate-600">PENDING</div>
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                        <span>Overall Project Progress</span>
                        <span className="text-emerald-600 font-black text-sm">{overallProgressPercent}%</span>
                      </div>
                      <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                        <div 
                          className="bg-[#2563eb] h-full rounded-full transition-all duration-500" 
                          style={{ width: `${overallProgressPercent}%` }} 
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setSelectedSprintProjectFilter(assignedProjects[0]?.name || 'All Assigned Projects');
                      setActiveTab('tasks');
                    }}
                    className="w-full py-3 bg-[#2563eb] hover:bg-blue-700 text-white rounded-xl text-xs font-extrabold shadow-xs hover:shadow-md transition-all cursor-pointer flex items-center justify-center space-x-2 mt-4"
                  >
                    <span>📊 View Sprint Board &rarr;</span>
                  </button>
                </div>
              </div>

              {/* RECOMMENDED MARKETPLACE JOBS SECTION */}
              <div className="space-y-4 pt-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                    <span>💼</span>
                    <span>RECOMMENDED MARKETPLACE JOBS</span>
                  </h3>
                  <button
                    onClick={() => setActiveTab('jobs')}
                    className="text-xs font-extrabold text-[#2563eb] hover:underline cursor-pointer flex items-center space-x-1"
                  >
                    <span>Browse All Jobs Feed &rarr;</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {jobs.length === 0 ? (
                    <div className="bg-white rounded-3xl p-10 text-center border border-slate-200/80 shadow-xs space-y-3">
                      <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-500 flex items-center justify-center mx-auto text-2xl">
                        💼
                      </div>
                      <h4 className="font-black text-slate-900 text-base">No open marketplace jobs available at this moment.</h4>
                      <p className="text-xs text-slate-500 max-w-sm mx-auto font-medium">
                        New opportunities will appear here soon. Keep checking!
                      </p>
                    </div>
                  ) : (
                    jobs.slice(0, 3).map(job => (
                      <div 
                        key={job.id} 
                        className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs hover:border-slate-300 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-2 max-w-2xl">
                          <div className="flex items-center space-x-3 flex-wrap gap-y-1.5">
                            <h4 className="font-black text-base text-slate-900">
                              {job.title}
                            </h4>
                            <span className="bg-blue-50 text-[#2563eb] font-extrabold text-xs px-3 py-0.5 rounded-lg border border-blue-200">
                              {job.budget}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-500">
                            <span className="font-bold text-slate-900">{job.client || 'Client Organization'}</span>
                            <span>•</span>
                            <span>{job.posted || 'Aug 11, 2026'}</span>
                            <span>•</span>
                            <div className="flex flex-wrap gap-1.5">
                              {(Array.isArray(job.skills) ? job.skills : typeof job.skills === 'string' ? job.skills.split(',').map(s => s.trim()) : []).slice(0, 4).map((s, i) => (
                                <span key={i} className="text-xs px-2.5 py-0.5 rounded-md font-bold bg-slate-100 text-slate-800 border border-slate-200/80">
                                  {s}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        <button 
                          onClick={() => { setSelectedJob(job); setShowBidModal(true); }}
                          className="px-4.5 py-2.5 bg-[#2563eb] hover:bg-blue-700 text-white rounded-xl text-xs font-extrabold shadow-2xs transition-all cursor-pointer shrink-0 self-start sm:self-center flex items-center space-x-1.5"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Submit Proposal / Bid</span>
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* TAB: FREELANCER EARNINGS & WALLET DASHBOARD */}
        {activeTab === 'earnings' && (() => {
          return (
            <FreelancerEarningsView
              userSession={userSession}
              contracts={freelancerDbContracts || []}
              apiFinancials={freelancerFinancials}
              onFinancialsChange={loadFreelancerFinancials}
              isDark={isDark}
              showToast={(msg, type) => setToast({ message: msg, type })}
              onNavigateHome={() => setActiveTab('workspace')}
            />
          );
        })()}

        {/* TAB: FREELANCER CONTRACTS & AGREEMENTS */}
        {activeTab === 'contracts' && (() => {
          const currentFlId = (userSession?.username || userSession?.user_id || userSession?.email || '').toLowerCase().trim();
          const currentFlName = (userSession?.name || '').toLowerCase().trim();

          const allContracts = (freelancerDbContracts || []).filter(c => {
            const fName = (c.freelancerName || c.freelancer || c.freelancerId || c.freelancer_id || '').toLowerCase().trim();
            if (!fName) return false;
            return (currentFlId && (fName === currentFlId || fName.includes(currentFlId) || currentFlId.includes(fName))) ||
                   (currentFlName && (fName === currentFlName || fName.includes(currentFlName) || currentFlName.includes(fName)));
          });

          const filteredContracts = allContracts.filter(c => {
            const matchesTab = contractTabFilter === 'All' ? true : (c.status || '').toLowerCase() === contractTabFilter.toLowerCase();
            const q = contractSearchQuery.toLowerCase();
            const matchesSearch = !q || (c.projectName || c.project || '').toLowerCase().includes(q) || (c.clientName || c.client || '').toLowerCase().includes(q) || (c.contractId || c.id || '').toLowerCase().includes(q);
            return matchesTab && matchesSearch;
          });

          const totalCount = allContracts.length;
          const activeCount = allContracts.filter(c => c.status === 'Active').length;
          const pendingCount = allContracts.filter(c => c.status === 'Pending').length;
          const completedCount = allContracts.filter(c => c.status === 'Completed').length;
          const totalContractValue = allContracts.reduce((sum, c) => {
            const amt = parseInt((c.amount || c.agreedAmount || '0').toString().replace(/[^0-9]/g, ''), 10) || 0;
            return sum + amt;
          }, 0);

          return (
            <div className="p-4 sm:p-6 lg:p-8 space-y-6">

              {/* HEADER AREA */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="editorial-page-title text-slate-900 flex items-center gap-2.5">
                    <span>My Contracts & Agreements</span>
                  </h2>
                  <p className="text-sm font-semibold text-slate-600 mt-1">
                    View and manage all your project contracts, agreements, and milestone terms.
                  </p>
                </div>
                <div className="bg-blue-50 text-[#2563eb] border border-blue-200 px-4 py-2 rounded-full text-xs font-extrabold flex items-center space-x-2 shrink-0 shadow-2xs">
                  <ShieldCheck className="w-4 h-4 text-[#2563eb]" />
                  <span>All contracts are legally binding and protected.</span>
                </div>
              </div>

              {/* TOP 5 STAT SUMMARY CARDS GRID */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {/* 1. TOTAL CONTRACTS */}
                <div className="p-5 rounded-3xl bg-white border border-slate-200/90 shadow-2xs flex justify-between items-start">
                  <div>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-blue-600">TOTAL CONTRACTS</span>
                    <h3 className="text-2xl font-black text-slate-900 mt-1">{totalCount}</h3>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">All time</p>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-blue-50 text-[#2563eb] border border-blue-100">
                    <FileText className="w-5 h-5 stroke-[2.5]" />
                  </div>
                </div>

                {/* 2. ACTIVE CONTRACTS */}
                <div className="p-5 rounded-3xl bg-white border border-slate-200/90 shadow-2xs flex justify-between items-start">
                  <div>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-600">ACTIVE CONTRACTS</span>
                    <h3 className="text-2xl font-black text-slate-900 mt-1">{activeCount}</h3>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">Ongoing projects</p>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                    <CheckSquare className="w-5 h-5 stroke-[2.5]" />
                  </div>
                </div>

                {/* 3. PENDING APPROVAL */}
                <div className="p-5 rounded-3xl bg-white border border-slate-200/90 shadow-2xs flex justify-between items-start">
                  <div>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600">PENDING APPROVAL</span>
                    <h3 className="text-2xl font-black text-slate-900 mt-1">{pendingCount}</h3>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">Awaiting your action</p>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-amber-50 text-amber-600 border border-amber-100">
                    <Clock className="w-5 h-5 stroke-[2.5]" />
                  </div>
                </div>

                {/* 4. COMPLETED CONTRACTS */}
                <div className="p-5 rounded-3xl bg-white border border-slate-200/90 shadow-2xs flex justify-between items-start">
                  <div>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-purple-600">COMPLETED CONTRACTS</span>
                    <h3 className="text-2xl font-black text-slate-900 mt-1">{completedCount}</h3>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">Successfully finished</p>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-purple-50 text-purple-600 border border-purple-100">
                    <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
                  </div>
                </div>

                {/* 5. TOTAL CONTRACT VALUE */}
                <div className="p-5 rounded-3xl bg-white border border-slate-200/90 shadow-2xs flex justify-between items-start">
                  <div>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-blue-600">TOTAL CONTRACT VALUE</span>
                    <h3 className="text-2xl font-black text-[#2563eb] mt-1">{totalContractValue > 0 ? `₹${totalContractValue.toLocaleString('en-IN')}` : '₹0'}</h3>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">Across all contracts</p>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-blue-50 text-[#2563eb] border border-blue-100">
                    <Wallet className="w-5 h-5 stroke-[2.5]" />
                  </div>
                </div>
              </div>

              {/* FILTER TABS & SEARCH BAR */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-2.5 rounded-2xl border border-slate-200/90 shadow-2xs">
                <div className="flex items-center space-x-1 overflow-x-auto">
                  {['All', 'Active', 'Pending', 'Completed', 'Cancelled'].map(tab => (
                    <button
                      key={tab}
                      onClick={() => setContractTabFilter(tab)}
                      className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                        contractTabFilter === tab
                          ? 'bg-blue-50 text-[#2563eb] border border-blue-200 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      {tab === 'All' ? 'All Contracts' : tab}
                    </button>
                  ))}
                </div>

                <div className="flex items-center space-x-2.5 shrink-0">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Search contracts..."
                      value={contractSearchQuery}
                      onChange={(e) => setContractSearchQuery(e.target.value)}
                      className="pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-blue-500 w-full sm:w-56"
                    />
                  </div>
                  <button className="px-3.5 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-extrabold text-slate-700 flex items-center space-x-1.5 cursor-pointer">
                    <Filter className="w-3.5 h-3.5 text-slate-500" />
                    <span>Filter</span>
                  </button>
                </div>
              </div>

              {/* CONTRACTS CARDS LIST */}
              <div className="space-y-4">
                {filteredContracts.length > 0 ? (
                  filteredContracts.map((c) => {
                    const status = c.status || 'Active';
                    const isCompleted = status === 'Completed';
                    const isPending = status === 'Pending';
                    const progress = c.milestoneProgress ?? (isCompleted ? 100 : isPending ? 0 : 50);

                    return (
                      <div
                        key={c.id || c.contractId}
                        className="p-5 rounded-3xl bg-white border border-slate-200/90 shadow-2xs hover:shadow-md transition-all flex flex-col md:flex-row md:items-center justify-between gap-6"
                      >
                        {/* Left: Badge & Contract Metadata */}
                        <div className="flex items-start space-x-4 max-w-xl">
                          <div className="flex flex-col items-center gap-1.5 shrink-0">
                            <div className={`p-3 rounded-2xl ${
                              isCompleted ? 'bg-purple-50 text-purple-600 border border-purple-200' :
                              isPending ? 'bg-amber-50 text-amber-600 border border-amber-200' :
                              'bg-blue-50 text-[#2563eb] border border-blue-200'
                            }`}>
                              <FileText className="w-5 h-5 stroke-[2.5]" />
                            </div>
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
                              isCompleted ? 'bg-purple-100 text-purple-700' :
                              isPending ? 'bg-amber-100 text-amber-700' :
                              'bg-emerald-100 text-emerald-800'
                            }`}>
                              {status}
                            </span>
                          </div>

                          <div className="space-y-1">
                            <h4 className="text-lg font-black text-slate-900 tracking-tight leading-snug">
                              {c.projectName || c.project || 'AI System Project'}
                            </h4>
                            <p className="text-xs font-bold text-slate-600">
                              Client: <span className="text-slate-900 font-extrabold">{c.clientName || c.client || 'Enterprise Client'}</span>
                            </p>
                            <p className="text-xs text-slate-700 font-semibold pt-0.5">
                              Start Date: <strong className="text-slate-900">{c.startDate || 'Sep 8, 2026'}</strong>
                              <span className="mx-1 text-slate-400">•</span>
                              Deadline: <strong className="text-slate-900">{c.deadline || c.endDate || calculateProjectDeadline(c.startDate || 'Sep 8, 2026', c.duration || '1 Month')}</strong>
                            </p>
                          </div>
                        </div>

                        {/* Middle: Contract Value & Milestones Progress */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 shrink-0">
                          <div>
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-700 block mb-0.5">CONTRACT VALUE</span>
                            <span className="text-lg font-black text-slate-900">{String(c.amount || c.agreedAmount || '₹1,50,000').replace(/\$/g, '₹')}</span>
                          </div>

                          <div>
                            <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                              <span>MILESTONES</span>
                              <span className="text-slate-700 font-black">{c.milestonesDone ?? (isCompleted ? 3 : isPending ? 0 : 2)} / {c.milestonesTotal ?? (isCompleted ? 3 : isPending ? 3 : 4)}</span>
                            </div>
                            <div className="flex items-center space-x-2">
                              <div className="w-36 h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                                  style={{ width: `${progress}%` }}
                                />
                              </div>
                              <span className="text-xs font-black text-slate-700">{progress}%</span>
                            </div>
                          </div>
                        </div>

                        {/* Right: Actions (Download PDF & View Details) */}
                        <div className="flex items-center space-x-2.5 shrink-0 self-start md:self-center">
                          <button
                            onClick={() => handleDownloadContractPDF(c)}
                            className="px-4 py-2 bg-blue-50 hover:bg-blue-100 text-[#2563eb] border border-blue-200 rounded-xl text-xs font-extrabold cursor-pointer flex items-center space-x-1.5 transition-all"
                          >
                            <Download className="w-3.5 h-3.5 stroke-[2.5]" />
                            <span>Download PDF</span>
                          </button>

                          <button
                            onClick={() => setSelectedContractDetail(c)}
                            className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-extrabold cursor-pointer flex items-center space-x-1.5 transition-all shadow-2xs"
                          >
                            <Eye className="w-3.5 h-3.5 stroke-[2.5]" />
                            <span>View Details</span>
                          </button>

                          <button className="p-2 text-slate-400 hover:text-slate-600 rounded-lg transition-colors cursor-pointer">
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-12 text-center rounded-3xl border border-dashed border-slate-300 bg-white space-y-3">
                    <FileText className="w-10 h-10 text-slate-400 mx-auto" />
                    <h3 className="font-extrabold text-base text-slate-900">No Contracts Found</h3>
                    <p className="text-xs text-slate-600 max-w-sm mx-auto">
                      Contracts assigned by clients will automatically appear here once accepted.
                    </p>
                  </div>
                )}
              </div>

              {/* BOTTOM INFORMATIONAL SHIELD BANNER */}
              <div className="p-4.5 rounded-2xl bg-blue-50/70 border border-blue-100 flex items-center space-x-3 text-xs">
                <ShieldCheck className="w-5 h-5 text-[#2563eb] shrink-0" />
                <div>
                  <strong className="font-bold text-slate-900">Secure & Legally Protected</strong>
                  <span className="text-slate-600 font-medium ml-2">
                    All contracts are digitally signed, legally binding, and encrypted for your protection. You can download and keep a copy for your records.
                  </span>
                </div>
              </div>
            </div>
          );
        })()}

        {/* TAB: PROJECT MEETINGS & JITSI VIDEO CALLS */}
        {activeTab === 'meetings' && (
          <MeetingsWorkspace
            role="freelancer"
            userSession={userSession}
            onToast={setToast}
          />
        )}

        {/* TAB: MESSAGES CHAT WORKSPACE */}
        {activeTab === 'messages' && (
          <div className="p-4 sm:p-6 lg:p-8 space-y-4">

            <MessagingCenter
              userSession={userSession}
              role="freelancer"
              isDark={isDark}
              onNavigateToProject={() => setActiveTab('jobs')}
              onNavigateToContract={() => setActiveTab('tasks')}
            />
          </div>
        )}

        {/* TAB: CLIENT REVIEWS & RATINGS */}
        {activeTab === 'reviews' && (
          <div className="p-8">
            <ClientReviewsView
              userSession={userSession}
              freelancerData={{
                name: currentFlName,
                user_id: currentFlId,
                username: currentFlId
              }}
              reviews={freelancerDbReviews}
              isDark={isDark}
              onNavigateHome={() => setActiveTab('workspace')}
              onNavigateToProjects={() => setActiveTab('my_projects')}
            />
          </div>
        )}

        {/* TAB: NOTIFICATIONS CENTER */}
        {activeTab === 'notifications' && (
          <div className="p-8">
            <NotificationCenter userSession={userSession} onNavigateTab={setActiveTab} onNavigateHome={() => setActiveTab('workspace')} />
          </div>
        )}

        {/* TAB: FREELANCER KYC / IDENTITY VERIFICATION */}
        {(activeTab === 'kyc' || activeTab === 'identity_verification' || activeTab === 'identity-verification') && (
          <FreelancerIdentityVerificationView
            userSession={userSession}
            currentUserId={userSession?.username || userSession?.user_id || userSession?.email || ''}
            isDark={isDark}
            showToastMessage={(msg, type) => setToast({ message: msg, type })}
            onNavigateHome={() => setActiveTab('workspace')}
          />
        )}

        {/* TAB: FREELANCER ACCOUNT & SYSTEM SETTINGS */}
        {activeTab === 'settings' && (
          <FreelancerSettingsView
            userSession={userSession}
            currentUserId={userSession?.username || userSession?.user_id || userSession?.email || ''}
            currentUserName={userSession?.name || userSession?.username || 'Freelancer'}
            isDark={isDark}
            onNavigateTab={setActiveTab}
            showToastMessage={(msg, type) => setToast({ message: msg, type })}
            onNavigateHome={() => setActiveTab('workspace')}
          />
        )}

        {/* MODAL: SUBMIT BID */}
        {showBidModal && selectedJob && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className={`p-6 rounded-3xl max-w-xl w-full border max-h-[90vh] overflow-y-auto ${isDark ? 'bg-[#081024] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'}`}>
              <h3 className="editorial-modal-title mb-2">Submit Proposal for {selectedJob.title}</h3>
              <p className="text-xs text-blue-500 font-bold mb-4">Client: {selectedJob.client} • Posted Budget: {selectedJob.budget}</p>
              <form onSubmit={handleSubmitBid} className="space-y-4">
                <div>
                  <label className="text-xs font-bold block mb-1">Your Total Bid Amount (₹ INR)</label>
                  <input type="number" required value={bidAmount} onChange={(e) => handleBidAmountChange(e.target.value)} className="w-full p-3 border rounded-xl text-xs bg-transparent" />
                </div>
                <div>
                  <label className="text-xs font-bold block mb-1">Estimated Delivery Time</label>
                  <input type="text" required value={deliveryTime} onChange={(e) => setDeliveryTime(e.target.value)} className="w-full p-3 border rounded-xl text-xs bg-transparent" />
                </div>

                {/* Milestone Budget Allocation Section */}
                {bidMilestoneAllocations.length > 0 && (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-black uppercase text-slate-700 tracking-wider">Milestone Budget Allocation</h4>
                      <span className="text-[11px] font-bold text-slate-500">
                        Sum: ₹{totalAllocatedSum.toLocaleString()} / ₹{targetBidNum.toLocaleString()}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">Distribute your total bid amount across the project's milestones. Sum must equal total bid.</p>

                    <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
                      {bidMilestoneAllocations.map((m, idx) => (
                        <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-slate-200 text-xs">
                          <div className="flex-1 pr-3">
                            <span className="font-extrabold text-slate-800 block text-xs truncate">{m.title}</span>
                          </div>
                          <div className="flex items-center space-x-1.5 shrink-0">
                            <span className="text-xs font-bold text-slate-500">₹</span>
                            <input
                              type="number"
                              required
                              value={m.amount}
                              onChange={(e) => handleMilestoneAllocationChange(idx, e.target.value)}
                              className="w-28 p-1.5 border rounded-lg text-xs font-bold text-slate-900 text-right bg-slate-50 focus:bg-white"
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Live Validation Indicator */}
                    <div className={`p-2.5 rounded-xl border text-xs font-bold flex items-center space-x-2 ${
                      isMilestoneAllocationValid
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-rose-50 border-rose-200 text-rose-700'
                    }`}>
                      {isMilestoneAllocationValid ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>✓ Milestone allocation matches total bid (₹{targetBidNum.toLocaleString()})</span>
                        </>
                      ) : (
                        <>
                          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>⚠ Milestone allocation (₹{totalAllocatedSum.toLocaleString()}) must equal your total bid amount (₹{targetBidNum.toLocaleString()}).</span>
                        </>
                      )}
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-xs font-bold block mb-1">Cover Letter & Proposal</label>
                  <textarea rows="4" required value={coverLetter} onChange={(e) => setCoverLetter(e.target.value)} placeholder="Explain why your experience matches this project..." className="w-full p-3 border rounded-xl text-xs bg-transparent"></textarea>
                </div>
                <div className="flex justify-end space-x-3 pt-2">
                  <button type="button" onClick={() => setShowBidModal(false)} className="px-4 py-2 text-xs">Cancel</button>
                  <button
                    type="submit"
                    disabled={!isMilestoneAllocationValid}
                    className={`px-5 py-2.5 rounded-xl text-sm font-bold flex items-center space-x-1.5 text-white ${
                      isMilestoneAllocationValid ? 'bg-blue-600 hover:bg-blue-700 cursor-pointer' : 'bg-slate-300 cursor-not-allowed'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Submit Bid Now</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: MY PROJECT DETAILS */}
        {selectedMyProjectDetail && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="p-6 sm:p-8 rounded-3xl max-w-2xl w-full bg-white border border-slate-200 text-slate-900 space-y-6 shadow-2xl animate-fadeIn max-h-[90vh] overflow-y-auto">
              {/* Modal Header */}
              <div className="flex items-start justify-between border-b pb-4 border-slate-100">
                <div className="flex items-center space-x-3.5">
                  <div className="p-3 rounded-2xl bg-blue-50 text-[#2563eb] border border-blue-200">
                    <FolderKanban className="w-6 h-6 stroke-[2.5]" />
                  </div>
                  <div>
                    <h3 className="editorial-modal-title text-slate-900">{selectedMyProjectDetail.title}</h3>
                    <div className="flex items-center space-x-2 text-xs font-bold text-blue-600 mt-0.5">
                      <span>Contract ID: {selectedMyProjectDetail.contractId}</span>
                      <span>•</span>
                      <span className="text-slate-500">{selectedMyProjectDetail.category}</span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedMyProjectDetail(null)}
                  className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Admin Project Verification Banner Section */}
              {(() => {
                const docStatus = (
                  selectedMyProjectDetail.documentVerificationStatus ||
                  selectedMyProjectDetail.verification_status ||
                  freelancerVerificationInfo?.verification_status ||
                  (freelancerVerificationInfo?.verified ? 'Approved' : 'Pending Verification')
                ).toLowerCase().trim();

                const isDocApproved = docStatus === 'approved' || (freelancerVerificationInfo?.verified === true && docStatus !== 'rejected');
                const isDocRejected = docStatus === 'rejected' || freelancerVerificationInfo?.verification_status === 'Rejected';

                return (
                  <div className={`p-4 rounded-2xl border space-y-2 ${
                    isDocApproved
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                      : isDocRejected
                      ? 'bg-rose-50/70 border-rose-200 text-rose-950'
                      : 'bg-amber-50/70 border-amber-200 text-amber-950'
                  }`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2 font-black text-xs">
                        {isDocApproved ? (
                          <>
                            <ShieldCheck className="w-4 h-4 text-emerald-600" />
                            <span>Document Verification Status: DOCUMENT VERIFIED BY ADMIN</span>
                          </>
                        ) : isDocRejected ? (
                          <>
                            <XCircle className="w-4 h-4 text-rose-600" />
                            <span>Document Verification Status: DOCUMENT VERIFICATION REJECTED</span>
                          </>
                        ) : (
                          <>
                            <Clock className="w-4 h-4 text-amber-600" />
                            <span>Document Verification Status: DOCUMENT VERIFICATION PENDING</span>
                          </>
                        )}
                      </div>
                      <span className="text-[11px] font-bold opacity-75">Ref: {selectedMyProjectDetail.contractId}</span>
                    </div>

                    {isDocRejected && (selectedMyProjectDetail.rejectionReason || freelancerVerificationInfo?.verification_rejection_reason) && (
                      <div className="p-3 bg-white/80 rounded-xl border border-rose-200 text-xs text-rose-700">
                        <strong className="font-bold block mb-0.5">Admin Rejection Feedback:</strong>
                        <span>{selectedMyProjectDetail.rejectionReason || freelancerVerificationInfo?.verification_rejection_reason}</span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Project Meta Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <span className="text-[10px] font-extrabold uppercase text-slate-400 block">CLIENT</span>
                  <p className="font-extrabold text-slate-900 text-xs truncate">{selectedMyProjectDetail.client}</p>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <span className="text-[10px] font-extrabold uppercase text-slate-400 block">BUDGET</span>
                  <p className="font-extrabold text-[#2563eb] text-xs">{formatCurrency(selectedMyProjectDetail.agreedAmount || selectedMyProjectDetail.agreed_amount || selectedMyProjectDetail.agreedBudget || selectedMyProjectDetail.budget)}</p>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <span className="text-[10px] font-extrabold uppercase text-slate-400 block">START DATE</span>
                  <p className="font-extrabold text-slate-900 text-xs">{selectedMyProjectDetail.startDate}</p>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <span className="text-[10px] font-extrabold uppercase text-slate-400 block">DEADLINE</span>
                  <p className="font-extrabold text-slate-900 text-xs">{selectedMyProjectDetail.deadline}</p>
                </div>
              </div>

              {/* Project Description Overview */}
              <div className="space-y-2">
                <h4 className="text-xs font-black uppercase text-slate-500 tracking-wider">Project Overview</h4>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-slate-700 font-medium leading-relaxed">
                  {selectedMyProjectDetail.description}
                </div>
              </div>

              {/* Sprint Tasks Breakdown */}
              <div className="space-y-2">
                <h4 className="text-xs font-black uppercase text-slate-500 tracking-wider">Sprint Deliverables</h4>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {selectedMyProjectDetail.milestones && selectedMyProjectDetail.milestones.length > 0 ? (
                    selectedMyProjectDetail.milestones.map((m, idx) => (
                      <div key={m.id || idx} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs">
                        <div className="space-y-0.5">
                          <h5 className="font-extrabold text-slate-900 text-xs">{m.title || `Phase ${idx + 1}`}</h5>
                          <p className="text-[11px] text-slate-500">Valued at {m.amount || '₹0'}</p>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                          (m.status || '').toLowerCase() === 'completed' || (m.status || '').toLowerCase() === 'approved'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}>
                          {m.status || 'In Progress'}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs">
                      <div>
                        <h5 className="font-extrabold text-slate-900 text-xs">Phase 1: Project Deliverable</h5>
                        <p className="text-[11px] text-slate-500">Milestones under active development</p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-blue-50 text-blue-700 border border-blue-200">
                        In Progress
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Modal Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  onClick={() => {
                    setSelectedMyProjectDetail(null);
                    setActiveTab('tasks');
                  }}
                  className="w-full sm:w-auto px-5 py-2.5 bg-blue-50 hover:bg-blue-100 text-[#2563eb] rounded-xl text-xs font-extrabold flex items-center justify-center space-x-2 cursor-pointer transition-colors border border-blue-200"
                >
                  <Kanban className="w-4 h-4" />
                  <span>Open Sprint Task Board</span>
                </button>
                <button
                  onClick={() => handleDownloadContractPDF(selectedMyProjectDetail)}
                  className="w-full sm:w-auto px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-extrabold flex items-center justify-center space-x-2 cursor-pointer shadow-xs transition-all"
                >
                  <Download className="w-4 h-4" />
                  <span>Download PDF Contract</span>
                </button>
                <button
                  onClick={() => setSelectedMyProjectDetail(null)}
                  className="w-full sm:w-auto px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-extrabold cursor-pointer transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CONTRACT DETAILS MODAL */}
        {selectedContractDetail && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="p-6 rounded-3xl max-w-xl w-full bg-white border border-slate-200 text-slate-900 space-y-5 shadow-2xl animate-fadeIn max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b pb-4 border-slate-100">
                <div className="flex items-center space-x-3">
                  <div className="p-2.5 rounded-2xl bg-blue-50 text-[#2563eb] border border-blue-200">
                    <FileText className="w-5 h-5 stroke-[2.5]" />
                  </div>
                  <div>
                    <h3 className="editorial-modal-title text-slate-900">{selectedContractDetail.projectName || selectedContractDetail.project}</h3>
                    <p className="text-xs font-bold text-blue-600">Contract ID: {selectedContractDetail.contractId || selectedContractDetail.id}</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedContractDetail(null)}
                  className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <span className="text-[10px] font-extrabold uppercase text-slate-700">CLIENT</span>
                  <p className="font-extrabold text-slate-900 text-sm">{selectedContractDetail.clientName || selectedContractDetail.client || 'Enterprise Client'}</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <span className="text-[10px] font-extrabold uppercase text-slate-700">CONTRACT VALUE (₹)</span>
                  <p className="font-extrabold text-[#2563eb] text-sm">{formatCurrency(selectedContractDetail.agreedAmount || selectedContractDetail.agreed_amount || selectedContractDetail.amount)}</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <span className="text-[10px] font-extrabold uppercase text-slate-700">START DATE</span>
                  <p className="font-extrabold text-slate-900">{selectedContractDetail.startDate || 'Aug 11, 2026'}</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <span className="text-[10px] font-extrabold uppercase text-slate-700">ESCROW STATUS</span>
                  <p className="font-extrabold text-emerald-600">Funded & Protected</p>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-black uppercase text-slate-800 tracking-wider">Agreed Milestone Breakdown</h4>
                <div className="space-y-2">
                  {(selectedContractDetail.milestones && selectedContractDetail.milestones.length > 0) ? (
                    selectedContractDetail.milestones.map((m, idx) => {
                      const mSt = (m.status || '').toLowerCase();
                      const isPaid = mSt === 'paid' || mSt === 'completed' || mSt === 'approved';
                      const isReview = mSt.includes('review') || mSt.includes('submitted');
                      const canSubmit = !isPaid && !isReview && m.id;
                      return (
                        <div key={m.id || idx} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs">
                          <div className="space-y-0.5">
                            <h5 className="font-extrabold text-slate-900 text-sm">
                              {m.title || `Phase ${idx + 1}: Milestone Task`}
                            </h5>
                            {m.description && (
                              <p className="text-xs text-slate-700 font-medium">{m.description}</p>
                            )}
                          </div>
                          <div className="text-right shrink-0 flex flex-col items-end gap-1">
                            <span className="font-black text-emerald-600 text-sm block">{m.amount || '₹750'}</span>
                            <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded ${
                              isPaid
                                ? 'bg-emerald-100 text-emerald-800'
                                : isReview
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}>
                              {m.status || 'Pending'}
                            </span>
                            {canSubmit && (
                              <button
                                onClick={() => handleSubmitMilestoneForReview(m.id)}
                                className="mt-1 px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-lg shadow-2xs cursor-pointer"
                              >
                                Submit for Review
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs">
                      <div className="space-y-0.5">
                        <h5 className="font-extrabold text-slate-900 text-sm">Phase 1: Project Deliverable</h5>
                        <p className="text-xs text-slate-700 font-medium">Core deliverable under active contract agreement</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-black text-emerald-600 text-sm block">{selectedContractDetail.agreedAmount || selectedContractDetail.amount || '₹0'}</span>
                        <span className="text-[10px] font-extrabold uppercase text-blue-600">Active</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
                <button
                  onClick={() => handleDownloadContractPDF(selectedContractDetail)}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-extrabold flex items-center space-x-2 cursor-pointer shadow-xs"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Contract PDF</span>
                </button>
                <button
                  onClick={() => setSelectedContractDetail(null)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-extrabold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* DEDICATED PROJECT DOCUMENT PREVIEW MODAL */}
        {projectDocPreviewModal && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
            <div className="w-full max-w-5xl h-[92vh] max-h-[920px] bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-slate-200">
              {/* Header */}
              <div className="px-5 py-4 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center space-x-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-blue-50 text-[#2563eb] border border-blue-200 flex items-center justify-center shrink-0">
                    {projectDocPreviewModal.isImage ? <ImageIcon className="w-5 h-5 text-blue-600" /> : <FileText className="w-5 h-5 text-blue-600" />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center space-x-2">
                      <h3 className="font-extrabold text-sm sm:text-base text-slate-900 truncate max-w-xs sm:max-w-md">
                        {projectDocPreviewModal.fileName}
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
                        {projectDocPreviewModal.isImage ? 'Architecture Diagram' : 'Project Specification PDF'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-medium truncate">
                      Project: <span className="text-slate-800 font-bold">{projectDocPreviewModal.projectTitle}</span> • Client: <span className="text-slate-700 font-semibold">{projectDocPreviewModal.clientName}</span>
                    </p>
                  </div>
                </div>

                {/* Header Action Buttons */}
                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    onClick={() => handleDownloadAttachedDoc(projectDocPreviewModal)}
                    className="px-3.5 py-2 bg-[#2563eb] hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all shadow-xs cursor-pointer"
                    title="Download document to device"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Document</span>
                  </button>

                  <a
                    href={projectDocPreviewModal.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer border border-slate-200"
                    title="Open in new browser tab"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>

                  <button
                    onClick={() => setProjectDocPreviewModal(null)}
                    className="p-2 bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 rounded-xl transition-colors cursor-pointer border border-slate-200"
                    title="Close preview"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Main Document Viewer Frame */}
              <div className="flex-1 w-full bg-slate-900 relative overflow-hidden flex flex-col items-center justify-center">
                {projectDocPreviewModal.loading && (
                  <div className="absolute inset-0 z-10 bg-slate-900 flex flex-col items-center justify-center text-white space-y-3 pointer-events-none">
                    <RefreshCw className="w-8 h-8 text-blue-400 animate-spin" />
                    <p className="text-xs font-bold text-slate-300">Loading document preview from secure storage...</p>
                  </div>
                )}

                {projectDocPreviewModal.error ? (
                  <div className="p-8 text-center text-white max-w-md space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center mx-auto">
                      <AlertTriangle className="w-6 h-6 text-rose-400" />
                    </div>
                    <h4 className="font-bold text-base text-slate-100">Unable to preview document</h4>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {projectDocPreviewModal.error}
                    </p>
                    <div className="pt-2 flex items-center justify-center space-x-3">
                      <button
                        onClick={() => handleDownloadAttachedDoc(projectDocPreviewModal)}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer"
                      >
                        Try Direct Download
                      </button>
                      <button
                        onClick={() => setProjectDocPreviewModal(null)}
                        className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                ) : projectDocPreviewModal.isImage ? (
                  <div className="w-full h-full p-4 flex items-center justify-center overflow-auto">
                    <img
                      src={projectDocPreviewModal.url}
                      alt={projectDocPreviewModal.fileName}
                      className="max-w-full max-h-full object-contain rounded-xl shadow-lg"
                      onLoad={() => setProjectDocPreviewModal(prev => prev ? ({ ...prev, loading: false }) : null)}
                      onError={() => setProjectDocPreviewModal(prev => prev ? ({ ...prev, loading: false, error: 'Failed to load image preview.' }) : null)}
                    />
                  </div>
                ) : (
                  <iframe
                    src={projectDocPreviewModal.url}
                    title={projectDocPreviewModal.fileName}
                    className="w-full h-full border-none"
                    onLoad={() => setProjectDocPreviewModal(prev => prev ? ({ ...prev, loading: false }) : null)}
                    onError={() => setProjectDocPreviewModal(prev => prev ? ({ ...prev, loading: false, error: 'Failed to render PDF preview in browser. Use the Download Document button above.' }) : null)}
                  />
                )}
              </div>

              {/* Footer status bar */}
              <div className="px-5 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 font-medium shrink-0">
                <span className="truncate">
                  FreeMatch AI Secure Document Stream • {projectDocPreviewModal.fileName}
                </span>
                <button
                  onClick={() => setProjectDocPreviewModal(null)}
                  className="font-bold text-slate-700 hover:text-slate-900 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: LOGOUT CONFIRMATION */}
        {showLogoutConfirm && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-sm w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl border border-slate-100 text-center animate-fadeIn">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center text-xl mx-auto font-bold">
                <LogOut className="w-6 h-6 text-rose-600" />
              </div>
              <div>
                <h3 className="editorial-modal-title text-slate-900">Are you sure you want to logout?</h3>
                <p className="text-xs text-slate-700 dark:text-slate-300 font-medium mt-1">You will be redirected back to the FreeMatch AI login screen.</p>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(false)}
                  className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs rounded-xl cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => { setShowLogoutConfirm(false); if (onSignOut) onSignOut(); }}
                  className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs rounded-xl shadow-md cursor-pointer transition-colors"
                >
                  Logout
                </button>
              </div>
            </div>
          </div>
        )}

      </main>

    </div>
  );
};

export default FreelancerDashboard;
