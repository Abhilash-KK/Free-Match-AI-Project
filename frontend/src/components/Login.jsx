/* eslint-disable */
import React, { useState, useEffect } from 'react';
import TiltCard from './TiltCard';
import { validateName, validateEmail } from '../utils/validationUtils';

const BACKEND_URL = (process.env.REACT_APP_BACKEND_URL || process.env.REACT_APP_API_URL || (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' ? 'https://freematch-ai-backend.onrender.com' : 'http://localhost:8000')).replace(/\/api\/?$/, '');
const API_BASE_URL = BACKEND_URL + '/api';

const Login = ({ userSession, setUserSession, onNavigate, initialMode = 'login', theme = 'dark', toggleTheme }) => {
  // Mode state: 'login' | 'register' | 'forgot-password'
  const [mode, setMode] = useState(initialMode === 'register' ? 'register' : 'login');
  
  // Role selection state: 'Client' | 'Freelancer' | 'Admin'
  const [role, setRole] = useState('Client');
  
  // Form State
  const [loginIdentifier, setLoginIdentifier] = useState('');
  
  // Registration Form State
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [regUserId, setRegUserId] = useState('');
  const [email, setEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [activePolicyModal, setActivePolicyModal] = useState(null); // 'privacy' | 'terms' | 'security' | null

  // Sign In Password State
  const [loginPassword, setLoginPassword] = useState('');

  // Forgot Password Direct Reset State
  const [resetEmail, setResetEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  // View Password Toggles for each field
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [showResetConfirmPassword, setShowResetConfirmPassword] = useState(false);

  // Interactive Showcase Image Carousel State
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  const showcaseImages = [
    {
      title: "AI Skill-Matching Engine (NLP)",
      subtitle: "Deep semantic analysis extracting skills & generating 0-100% compatibility scores.",
      src: "/ai_matching_hero.jpg"
    },
    {
      title: "AI Scrum Master & GitHub Progress Tracker",
      subtitle: "Automated daily check-ins & GitHub REST API code contribution verification.",
      src: "/ai_matching_hero.jpg"
    },
    {
      title: "Milestone Escrow & Fraud Shield",
      subtitle: "Stripe/Razorpay payment protection & PyTorch anomaly detection.",
      src: "/ai_matching_hero.jpg"
    }
  ];

  // Auto rotate showcase images every 4.5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveImageIndex((prev) => (prev + 1) % showcaseImages.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [showcaseImages.length]);

  // Pre-warm backend API when Login screen mounts to eliminate cold-start delay
  useEffect(() => {
    try {
      fetch(`${API_BASE_URL}/health/`, { method: 'GET', keepalive: true }).catch(() => {});
    } catch (e) {}
  }, []);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [deactivatedUserHandle, setDeactivatedUserHandle] = useState('');

  const handleReactivateFromLogin = async () => {
    const handleToReactivate = deactivatedUserHandle || loginIdentifier.trim();
    if (!handleToReactivate) return;

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/reactivate-account/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: handleToReactivate })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({
          type: 'success',
          text: 'Account reactivated successfully! You can now log in.'
        });
        setDeactivatedUserHandle('');
      } else if (res.status === 403 && (data.suspended || (data.error && data.error.toLowerCase().includes('suspended')))) {
        setMessage({
          type: 'suspended',
          text: 'Your account has been suspended.'
        });
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to reactivate account.' });
      }
    } catch (e) {
      setMessage({ type: 'error', text: 'Network error reactivating account.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialMode === 'register') {
      setMode('register');
      setRole((prev) => (prev === 'Admin' || prev === 'Scrum Master' ? 'Client' : prev));
    } else if (initialMode === 'login') {
      setMode('login');
    }
  }, [initialMode]);

  useEffect(() => {
    if (mode === 'register' && (role === 'Admin' || role === 'Scrum Master')) {
      setRole('Client');
    }
  }, [mode, role]);

  useEffect(() => {
    if (mode === 'register') {
      setFirstName('');
      setLastName('');
      setRegUserId('');
      setEmail('');
      setRegPassword('');
      setRegConfirmPassword('');
    }
  }, [mode]);

  // Registered Users Registry (persisted in LocalStorage)
  const [registeredUsers, setRegisteredUsers] = useState(() => {
    const saved = localStorage.getItem('freematch_registered_users');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [
      {
        user_id: 'admin',
        first_name: 'System',
        last_name: 'Admin',
        name: 'System Admin',
        email: 'admin@freematch.ai',
        password: 'Password123!',
        role: 'admin'
      }
    ];
  });

  useEffect(() => {
    localStorage.setItem('freematch_registered_users', JSON.stringify(registeredUsers));
  }, [registeredUsers]);


  // Map internal role values: Client -> client, Freelancer -> freelancer, Scrum Master -> scrum_master, Admin -> admin
  const getMappedRole = (selectedRole) => {
    if (selectedRole === 'Client') return 'client';
    if (selectedRole === 'Freelancer') return 'freelancer';
    if (selectedRole === 'Scrum Master') return 'scrum_master';
    return 'admin';
  };

  // Direct Password Reset (Work Email, New Password, Confirm Password)
  const handleResetPassword = (e) => {
    e.preventDefault();
    setMessage(null);

    const targetEmail = resetEmail.trim().toLowerCase();

    if (!targetEmail) {
      setMessage({ type: 'error', text: 'Please enter your registered work email.' });
      return;
    }

    const existingUser = registeredUsers.find((u) => u.email.toLowerCase() === targetEmail);
    if (!existingUser) {
      setMessage({ type: 'error', text: `No account found registered under "${targetEmail}".` });
      return;
    }

    if (newPassword.length < 6) {
      setMessage({ type: 'error', text: 'New password must be at least 6 characters long.' });
      return;
    }

    if (newPassword !== confirmPassword) {
      setMessage({ type: 'error', text: 'Passwords do not match. Please verify.' });
      return;
    }

    setLoading(true);
    setTimeout(() => {
      setRegisteredUsers((prev) =>
        prev.map((u) => (u.email.toLowerCase() === targetEmail ? { ...u, password: newPassword } : u))
      );

      setLoading(false);
      setLoginIdentifier(targetEmail);
      setLoginPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setMessage({
        type: 'success',
        text: 'Password updated successfully! You can now log in using your new password.'
      });
      setMode('login');
    }, 500);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage(null);

    const targetRole = getMappedRole(role);

    if (mode === 'register') {
      setMessage(null);

      if (targetRole === 'admin' || targetRole === 'scrum_master') {
        setMessage({ type: 'error', text: 'Public registration is only available for Client and Freelancer accounts.' });
        return;
      }

      const vFirstName = validateName(firstName, 'First Name');
      if (!vFirstName.valid) {
        setMessage({ type: 'error', text: vFirstName.error });
        return;
      }

      const vLastName = validateName(lastName, 'Last Name', 1);
      if (!vLastName.valid) {
        setMessage({ type: 'error', text: vLastName.error });
        return;
      }

      const vEmail = validateEmail(email);
      if (!vEmail.valid) {
        setMessage({ type: 'error', text: vEmail.error });
        return;
      }

      if (!regUserId.trim()) {
        setMessage({ type: 'error', text: 'Please choose a User ID / Handle.' });
        return;
      }

      if (regPassword.length < 6) {
        setMessage({ type: 'error', text: 'Password must be at least 6 characters long.' });
        return;
      }

      if (regPassword !== regConfirmPassword) {
        setMessage({ type: 'error', text: 'Set Password and Confirm Password do not match.' });
        return;
      }

      setLoading(true);
      const newEmail = email.trim().toLowerCase();
      const newUserId = regUserId.trim().toLowerCase();

      const existingUser = registeredUsers.find(
        (u) => u.email.toLowerCase() === newEmail || (u.user_id && u.user_id.toLowerCase() === newUserId)
      );

      if (existingUser) {
        setLoading(false);
        setMessage({ 
          type: 'error', 
          text: `Account with Email "${newEmail}" or User ID "${newUserId}" already exists. Please Log In.` 
        });
        return;
      }

      const newUserObj = {
        user_id: newUserId,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        name: `${firstName.trim()} ${lastName.trim()}`,
        email: newEmail,
        password: regPassword,
        role: targetRole,
        status: 'Active'
      };

      try {
        const response = await fetch(`${API_BASE_URL}/auth/register/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user_id: newUserId,
            email: newEmail,
            password: regPassword,
            first_name: firstName.trim(),
            last_name: lastName.trim(),
            role: targetRole
          }),
        });

        if (response.ok) {
          const data = await response.json();
          setRegisteredUsers((prev) => [...prev, newUserObj]);
          setUserSession({ ...(data.user || newUserObj), token: data.token });
        } else {
          const errData = await response.json().catch(() => ({ detail: 'Registration failed' }));
          setMessage({ type: 'error', text: errData.error || errData.detail || errData.message || 'Registration failed' });
        }
      } catch (err) {
        setRegisteredUsers((prev) => [...prev, newUserObj]);
        setUserSession(newUserObj);
      } finally {
        setLoading(false);
      }
      return;
    }

    // Sign In Flow (Supports login by Email ID OR User ID)
    setLoading(true);
    const enteredIdentifier = loginIdentifier.trim().toLowerCase();

    if (!enteredIdentifier) {
      setLoading(false);
      setMessage({ type: 'error', text: 'Please enter your Work Email Address or User ID.' });
      return;
    }

    if (!loginPassword) {
      setLoading(false);
      setMessage({ type: 'error', text: 'Please enter your Security Password.' });
      return;
    }

    // Set up request with AbortController timeout to guarantee UI responsiveness
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/login/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          email: enteredIdentifier,
          identifier: enteredIdentifier,
          password: loginPassword,
          role: targetRole
        }),
      });

      clearTimeout(timeoutId);
      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        setUserSession({
          ...data.user,
          role: data.user.role || targetRole,
          token: data.token,
        });
        setMessage(null);
        return;
      } else if (response.status === 403) {
        if (data.suspended || data.is_suspended || (data.error && data.error.toLowerCase().includes('suspended'))) {
          setMessage({
            type: 'suspended',
            text: 'Your account has been suspended.'
          });
        } else if (data.deactivated || (data.error && data.error.toLowerCase().includes('deactivated'))) {
          setDeactivatedUserHandle(data.user_id || enteredIdentifier);
          setMessage({
            type: 'deactivated',
            text: 'Your account is currently deactivated.'
          });
        } else {
          setMessage({ type: 'error', text: data.error || 'Incorrect account type for this account.' });
        }
        return;
      } else if (response.status === 401 || response.status === 400) {
        setMessage({
          type: 'error',
          text: data.error || 'Invalid Email ID / User ID or password. Please check your credentials.'
        });
        return;
      } else {
        setMessage({
          type: 'error',
          text: data.error || `Server error (${response.status}). Please try again in a moment.`
        });
        return;
      }
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === 'AbortError') {
        setMessage({
          type: 'error',
          text: 'Authentication request timed out. The server may be waking up, please try again.'
        });
      } else {
        setMessage({
          type: 'error',
          text: 'Unable to connect to the authentication server. Please check your network connection and try again.'
        });
      }
    } finally {
      setLoading(false);
    }
  };



  const isDark = false;

  // Render Exact Screenshot Eye Icon
  const renderEyeIcon = (isVisible) => {
    if (isVisible) {
      // Eye Visible (Matching user screenshot)
      return (
        <svg className="w-5 h-5 text-blue-500 hover:text-blue-400 transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
          <circle cx="12" cy="12" r="3" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      );
    }
    // Eye Hidden / Outline
    return (
      <svg className="w-5 h-5 text-slate-600 dark:text-slate-300 hover:text-slate-600 transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        <circle cx="12" cy="12" r="3" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        <line x1="3" y1="3" x2="21" y2="21" strokeWidth="1.8" strokeLinecap="round"/>
      </svg>
    );
  };

  return (
    <div className={`min-h-screen w-full grid grid-cols-1 lg:grid-cols-2 font-sans selection:bg-blue-600 selection:text-white transition-colors duration-200 ${
      isDark ? 'bg-[#030712] text-slate-100' : 'bg-[#f8fafc] text-slate-900'
    }`}>
      
      {/* LEFT SIDE PANEL (Showcase aligned with Official Project Specs) */}
      <div className={`relative hidden lg:flex flex-col justify-between p-10 lg:p-14 overflow-hidden text-white transition-colors duration-200 ${
        isDark ? 'bg-[#030717] border-r border-slate-800/60' : 'bg-[#091834] border-r border-blue-900/30'
      }`}>
        
        {/* Cyber Grid Background Overlay */}
        <div className="absolute inset-0 bg-[radial-gradient(#3b82f6_1px,transparent_1px)] [background-size:24px_24px] opacity-15 pointer-events-none"></div>

        {/* Multi-Layered Glowing Background Orbs */}
        <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-blue-600/20 rounded-full blur-[140px] pointer-events-none"></div>
        <div className="absolute bottom-10 -left-10 w-[380px] h-[380px] bg-indigo-600/15 rounded-full blur-[110px] pointer-events-none"></div>

        {/* Top Header Brand Logo */}
        <div 
          onClick={() => onNavigate('landing')}
          className="relative z-10 flex flex-col cursor-pointer group w-fit"
        >
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 text-white flex items-center justify-center shadow-[0_0_20px_rgba(37,99,235,0.5)] group-hover:scale-105 transition-transform border border-blue-400/40">
              <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <circle cx="6" cy="12" r="2.5" strokeWidth="2.2" />
                <circle cx="18" cy="6" r="2.5" strokeWidth="2.2" />
                <circle cx="18" cy="18" r="2.5" strokeWidth="2.2" />
                <path d="M8.5 10.8l7-3.6M8.5 13.2l7 3.6" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </div>
            <span className="font-extrabold text-2xl tracking-tight text-white font-sans">
              FreeMatch AI
            </span>
          </div>
          <p className="text-xs text-slate-300 font-normal mt-2 max-w-md">
            Freelancer-Client Marketplace with AI Skill Matching & Automated Progress Tracking.
          </p>
        </div>

        {/* Center Glassmorphic Smart Match Graphic Showcase */}
        <div className="relative z-10 my-auto py-4 w-full max-w-lg mx-auto">
          <TiltCard maxTilt={10}>
            {/* Glass Card Box with Multi-Depth Glow */}
            <div className={`relative rounded-3xl p-6 sm:p-8 shadow-[0_0_50px_rgba(13,91,225,0.35)] overflow-hidden backdrop-blur-2xl transition-all duration-300 border ${
              isDark 
                ? 'bg-[#060e22]/90 border-blue-500/40' 
                : 'bg-[#0a1e45]/95 border-blue-400/40'
            }`}>
            
            {/* Top Live Stats Badge (Left) */}
            <div className="absolute top-5 left-5 z-20 flex items-center space-x-2 bg-[#091533]/90 border border-slate-700/80 px-3 py-1 rounded-full text-xs text-slate-300 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>GitHub API Synced</span>
            </div>

            {/* Top Right AI Smart Match Badge */}
            <div className="absolute top-5 right-5 z-20 flex items-center space-x-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-3.5 py-1.5 rounded-2xl shadow-[0_0_25px_rgba(13,91,225,0.6)] border border-blue-300/40">
              <svg className="w-4 h-4 text-blue-100 animate-spin-slow" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" />
              </svg>
              <div className="text-left leading-tight">
                <div className="text-xs font-bold tracking-tight">AI Skill Match 98.4%</div>
                <div className="text-xs text-blue-200 uppercase tracking-widest font-semibold">NLP SEMANTIC ENGINE</div>
              </div>
            </div>

            {/* Inner Content */}
            <div className="relative pt-8 pb-2 flex flex-col items-center justify-center">
              
              {/* Card Header Title */}
              <div className="text-center mb-4 max-w-sm mx-auto">
                <span className="inline-block px-3 py-0.5 text-xs font-extrabold tracking-widest text-blue-400 uppercase bg-blue-950/80 border border-blue-800/80 rounded-full mb-1.5">
                  Phase 2: Intelligent Automation
                </span>
                <h4 className="font-editorial text-2xl text-white">Core System <span className="font-editorial-italic text-blue-300">Architecture</span></h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Natural Language Processing & GitHub REST API integration for transparent execution.
                </p>
              </div>

              {/* High-Resolution AI Showcase Image Slider Container */}
              <div className="relative w-full h-56 sm:h-60 rounded-2xl overflow-hidden border border-blue-500/40 my-2 shadow-[0_0_30px_rgba(13,91,225,0.3)] group">
                <img
                  src={showcaseImages[activeImageIndex].src}
                  alt={showcaseImages[activeImageIndex].title}
                  className="w-full h-full object-cover transition-all duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#060e22] via-[#060e22]/40 to-transparent flex flex-col justify-end p-4">
                  <h5 className="text-sm font-bold text-white tracking-tight">
                    {showcaseImages[activeImageIndex].title}
                  </h5>
                  <p className="text-xs text-slate-300 font-normal mt-0.5">
                    {showcaseImages[activeImageIndex].subtitle}
                  </p>
                </div>
              </div>

              {/* Interactive Carousel Slide Indicators */}
              <div className="flex items-center justify-center space-x-2 my-2">
                {showcaseImages.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImageIndex(idx)}
                    className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                      activeImageIndex === idx ? 'w-7 bg-[#0d5be1] shadow-[0_0_12px_rgba(13,91,225,0.8)]' : 'w-2 bg-slate-700 hover:bg-slate-500'
                    }`}
                    title={img.title}
                  />
                ))}
              </div>

            </div>

            {/* Floating Executive Testimonial Box */}
            <div className="mt-2 bg-[#081533]/95 border border-blue-500/40 rounded-2xl p-3.5 backdrop-blur-xl relative z-20 max-w-sm shadow-xl">
              <div className="flex items-center space-x-1 text-amber-400 text-xs mb-1">
                <span>★</span><span>★</span><span>★</span><span>★</span><span>★</span>
              </div>
              <p className="text-xs text-slate-100 italic font-medium leading-relaxed mb-1.5">
                "FreeMatch AI's automated GitHub progress tracking and NLP skill matching eliminated micromanagement friction completely."
              </p>
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-300">
                  Lead Evaluator @ Dept. of Computer Applications
                </p>
                <span className="px-2 py-0.5 bg-blue-600/30 text-blue-300 rounded-full text-xs font-bold border border-blue-400/30">
                  ✓ Verified Research
                </span>
              </div>
            </div>

          </div>
          </TiltCard>
        </div>

        {/* Bottom Footer Tracking Line */}
        <div className="relative z-10 text-xs font-bold tracking-[0.25em] text-slate-600 dark:text-slate-300 flex items-center justify-between w-full pt-4 border-t border-slate-700/50">
          <span>ALGORITHMIC</span>
          <div className="flex-1 mx-4 h-[1px] bg-gradient-to-r from-transparent via-blue-500 to-transparent opacity-60"></div>
          <span>TRUST</span>
        </div>
      </div>

      {/* RIGHT SIDE PANEL (Form Workspace) */}
      <div className={`flex flex-col justify-between p-4 sm:p-10 lg:p-16 min-h-screen transition-colors duration-200 ${
        isDark ? 'bg-[#040814] text-slate-100' : 'bg-white text-slate-900'
      }`}>
        
        {/* Top Header Bar */}
        <div className="flex items-center justify-between w-full mb-6">
          {/* Mobile Logo */}
          <div 
            onClick={() => onNavigate('landing')}
            className="flex lg:hidden items-center space-x-2 cursor-pointer"
          >
            <div className="w-7 h-7 rounded-lg bg-[#0d5be1] text-white flex items-center justify-center">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z" />
              </svg>
            </div>
            <span className={`font-bold text-base tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
              FreeMatch AI
            </span>
          </div>

          <div className="flex items-center space-x-3 ml-auto">
            <button
              onClick={() => onNavigate('landing')}
              className="hidden sm:inline-flex items-center space-x-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span>Back to Home</span>
            </button>
          </div>
        </div>

        {/* Center Main Form */}
        <div className="w-full max-w-md mx-auto my-auto py-2">
          
          {/* Alert Notification */}
          {message && (
            <div
              className={`mb-5 p-4 rounded-2xl text-xs font-semibold space-y-2.5 ${
                message.type === 'error'
                  ? isDark ? 'bg-rose-950/70 text-rose-300 border border-rose-800/80' : 'bg-rose-50 text-rose-700 border border-rose-200'
                  : message.type === 'suspended'
                  ? isDark ? 'bg-rose-950/80 text-rose-300 border border-rose-800/80' : 'bg-rose-50 text-rose-900 border border-rose-300'
                  : message.type === 'deactivated'
                  ? isDark ? 'bg-amber-950/80 text-amber-300 border border-amber-800/80' : 'bg-amber-50 text-amber-900 border border-amber-300'
                  : isDark ? 'bg-blue-950/70 text-blue-300 border border-blue-800/80' : 'bg-blue-50 text-blue-700 border border-blue-200'
              }`}
            >
              <p className="font-extrabold flex items-center gap-1.5 text-xs">
                {(message.type === 'deactivated' || message.type === 'suspended') && '🔒 '}
                {message.text}
              </p>

              {message.type === 'suspended' && (
                <div className="pt-2 border-t border-rose-300/40 dark:border-rose-800/40">
                  <p className="text-xs font-medium text-rose-800 dark:text-rose-300 leading-relaxed">
                    Your account has been suspended by the administrator. Only an administrator can reactivate this account. Please contact the administrator for assistance.
                  </p>
                </div>
              )}

              {message.type === 'deactivated' && (
                <div className="pt-2 space-y-2 border-t border-amber-300/40 dark:border-amber-800/40">
                  <p className="text-xs font-medium text-amber-800 dark:text-amber-300 leading-relaxed">
                    Your complete profile, projects, contracts, reviews, and historical records are preserved 100%. Would you like to reactivate your account now?
                  </p>
                  <button
                    type="button"
                    onClick={handleReactivateFromLogin}
                    disabled={loading}
                    className="w-full py-2.5 px-3 bg-amber-600 hover:bg-amber-700 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer"
                  >
                    {loading ? 'Reactivating...' : 'Reactivate Account Now'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* VIEW MODE 1: FORGOT PASSWORD */}
          {mode === 'forgot-password' && (
            <div>
              <div className="text-center mb-6">
                <h2 className={`editorial-page-title ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Reset <span className="font-editorial-italic text-[#0d5be1]">Password</span>
                </h2>
                <p className={`mt-2 text-xs sm:text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  Enter your registered work email and your new password.
                </p>
              </div>

              <form onSubmit={handleResetPassword} className="space-y-4">
                {/* Registered Work Email */}
                <div>
                  <label className={`block text-sm font-bold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    Work Email Address
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-600 dark:text-slate-300">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <input
                      type="email"
                      required
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="john@freematch.ai"
                      className={`w-full pl-10 pr-4 py-3 border rounded-2xl text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all ${
                        isDark 
                          ? 'bg-[#09142e]/90 text-white border-slate-700/80 placeholder-slate-400' 
                          : 'bg-slate-50 text-slate-900 border-slate-300 placeholder-slate-400'
                      }`}
                    />
                  </div>
                </div>

                {/* New Security Password with View Password Toggle */}
                <div>
                  <label className={`block text-sm font-bold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    New Security Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-600 dark:text-slate-300">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                    </div>
                    <input
                      type={showResetPassword ? 'text' : 'password'}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className={`w-full pl-10 pr-11 py-3 border rounded-2xl text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all ${
                        isDark 
                          ? 'bg-[#09142e]/90 text-white border-slate-700/80 placeholder-slate-400' 
                          : 'bg-slate-50 text-slate-900 border-slate-300 placeholder-slate-400'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPassword(!showResetPassword)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center cursor-pointer"
                      title={showResetPassword ? "Hide Password" : "View Password"}
                    >
                      {renderEyeIcon(showResetPassword)}
                    </button>
                  </div>
                </div>

                {/* Confirm New Password with View Password Toggle */}
                <div>
                  <label className={`block text-sm font-bold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-600 dark:text-slate-300">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                    </div>
                    <input
                      type={showResetConfirmPassword ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className={`w-full pl-10 pr-11 py-3 border rounded-2xl text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all ${
                        isDark 
                          ? 'bg-[#09142e]/90 text-white border-slate-700/80 placeholder-slate-400' 
                          : 'bg-slate-50 text-slate-900 border-slate-300 placeholder-slate-400'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetConfirmPassword(!showResetConfirmPassword)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center cursor-pointer"
                      title={showResetConfirmPassword ? "Hide Password" : "View Password"}
                    >
                      {renderEyeIcon(showResetConfirmPassword)}
                    </button>
                  </div>
                </div>

                {/* Submit Reset Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#0d5be1] hover:bg-blue-600 text-white font-bold py-3.5 px-4 rounded-2xl transition-all duration-200 shadow-[0_0_25px_rgba(13,91,225,0.4)] flex items-center justify-center space-x-2 text-sm cursor-pointer active:scale-[0.99] mt-6"
                >
                  <span>{loading ? 'Updating Password...' : 'Reset Password & Sign In'}</span>
                </button>

                <div className="text-center mt-4">
                  <button
                    type="button"
                    onClick={() => { setMode('login'); setMessage(null); }}
                    className="text-xs font-semibold text-blue-500 hover:underline cursor-pointer"
                  >
                    ← Back to Sign In
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* VIEW MODES 2 & 3: LOGIN / REGISTER */}
          {(mode === 'login' || mode === 'register') && (
            <div>
              {/* Title Header */}
              <div className="text-center mb-6">
                <h2 className={`editorial-page-title ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {mode === 'register' ? (
                    <>Create <span className="font-editorial-italic text-[#0d5be1]">Account</span></>
                  ) : (
                    <>Welcome <span className="font-editorial-italic text-[#0d5be1]">Back</span></>
                  )}
                </h2>
                <p className={`mt-2 text-xs sm:text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {mode === 'register'
                    ? 'Join the elite network of professional matches.'
                    : 'Securely sign in using your Email ID or User ID.'}
                </p>
              </div>

              {/* Role Segmented Switcher (Client | Freelancer for Register; Client | Freelancer | Scrum Master | Admin for Sign In) */}
              <div className={`mb-6 p-1 rounded-2xl flex space-x-1 border transition-colors ${
                isDark ? 'bg-[#0c162d] border-slate-800/80' : 'bg-slate-100 border-slate-200'
              }`}>
                {(mode === 'register' ? ['Client', 'Freelancer'] : ['Client', 'Freelancer', 'Scrum Master', 'Admin']).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`flex-1 py-2.5 px-2 text-[11px] sm:text-xs font-bold rounded-xl transition-all duration-200 cursor-pointer whitespace-nowrap ${
                      role === r
                        ? 'bg-[#0d5be1] text-white shadow-[0_0_15px_rgba(13,91,225,0.4)]'
                        : isDark ? 'text-slate-600 dark:text-slate-300 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              {/* Form Fields */}
              <form onSubmit={handleSubmit} className="space-y-4">
                
                {/* REGISTER FIELDS: First Name & Last Name (Separate inputs) */}
                {mode === 'register' && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      {/* First Name */}
                      <div>
                        <label className={`block text-sm font-bold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                          First Name
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-600 dark:text-slate-300">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                          </div>
                          <input
                            type="text"
                            required
                            autoComplete="off"
                            value={firstName}
                            onChange={(e) => setFirstName(e.target.value)}
                            placeholder="e.g. Jonathan"
                            className={`w-full pl-9 pr-3 py-3 border rounded-2xl text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all ${
                              isDark 
                                ? 'bg-[#09142e]/90 text-white border-slate-700/80 placeholder-slate-400' 
                                : 'bg-slate-50 text-slate-900 border-slate-300 placeholder-slate-400'
                            }`}
                          />
                        </div>
                      </div>

                      {/* Last Name */}
                      <div>
                        <label className={`block text-sm font-bold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                          Last Name
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-600 dark:text-slate-300">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                          </div>
                          <input
                            type="text"
                            required
                            autoComplete="off"
                            value={lastName}
                            onChange={(e) => setLastName(e.target.value)}
                            placeholder="e.g. Doe"
                            className={`w-full pl-9 pr-3 py-3 border rounded-2xl text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all ${
                              isDark 
                                ? 'bg-[#09142e]/90 text-white border-slate-700/80 placeholder-slate-400' 
                                : 'bg-slate-50 text-slate-900 border-slate-300 placeholder-slate-400'
                            }`}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Registration User ID / Handle */}
                    <div>
                      <label className={`block text-sm font-bold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        User ID / Handle <span className="text-slate-600 dark:text-slate-300 font-normal">(for login)</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-600 dark:text-slate-300">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
                          </svg>
                        </div>
                        <input
                          type="text"
                          required
                          autoComplete="off"
                          value={regUserId}
                          onChange={(e) => setRegUserId(e.target.value)}
                          placeholder="e.g. jonathan123"
                          className={`w-full pl-10 pr-4 py-3 border rounded-2xl text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all ${
                            isDark 
                              ? 'bg-[#09142e]/90 text-white border-slate-700/80 placeholder-slate-400' 
                              : 'bg-slate-50 text-slate-900 border-slate-300 placeholder-slate-400'
                          }`}
                        />
                      </div>
                    </div>

                    {/* Registration Work Email */}
                    <div>
                      <label className={`block text-sm font-bold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        Work Email Address
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-600 dark:text-slate-300">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                          </svg>
                        </div>
                        <input
                          type="email"
                          required
                          autoComplete="off"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="e.g. jonathan@gmail.com"
                          className={`w-full pl-10 pr-4 py-3 border rounded-2xl text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all ${
                            isDark 
                              ? 'bg-[#09142e]/90 text-white border-slate-700/80 placeholder-slate-400' 
                              : 'bg-slate-50 text-slate-900 border-slate-300 placeholder-slate-400'
                          }`}
                        />
                      </div>
                    </div>

                    {/* Set Security Password (with View Password toggle) */}
                    <div>
                      <label className={`block text-sm font-bold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        Set Security Password
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-600 dark:text-slate-300">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                          </svg>
                        </div>
                        <input
                          type={showRegPassword ? 'text' : 'password'}
                          required
                          autoComplete="new-password"
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Enter your password"
                          className={`w-full pl-10 pr-11 py-3 border rounded-2xl text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all ${
                            isDark 
                              ? 'bg-[#09142e]/90 text-white border-slate-700/80 placeholder-slate-400' 
                              : 'bg-slate-50 text-slate-900 border-slate-300 placeholder-slate-400'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegPassword(!showRegPassword)}
                          className="absolute inset-y-0 right-0 pr-3.5 flex items-center cursor-pointer"
                          title={showRegPassword ? "Hide Password" : "View Password"}
                        >
                          {renderEyeIcon(showRegPassword)}
                        </button>
                      </div>
                    </div>

                    {/* Confirm Security Password (with View Password toggle) */}
                    <div>
                      <label className={`block text-sm font-bold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        Confirm Security Password
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-600 dark:text-slate-300">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                          </svg>
                        </div>
                        <input
                          type={showRegConfirmPassword ? 'text' : 'password'}
                          required
                          autoComplete="new-password"
                          value={regConfirmPassword}
                          onChange={(e) => setRegConfirmPassword(e.target.value)}
                          placeholder="Confirm your password"
                          className={`w-full pl-10 pr-11 py-3 border rounded-2xl text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all ${
                            isDark 
                              ? 'bg-[#09142e]/90 text-white border-slate-700/80 placeholder-slate-400' 
                              : 'bg-slate-50 text-slate-900 border-slate-300 placeholder-slate-400'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegConfirmPassword(!showRegConfirmPassword)}
                          className="absolute inset-y-0 right-0 pr-3.5 flex items-center cursor-pointer"
                          title={showRegConfirmPassword ? "Hide Password" : "View Password"}
                        >
                          {renderEyeIcon(showRegConfirmPassword)}
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {/* SIGN IN FIELDS: Email ID OR User ID */}
                {mode === 'login' && (
                  <>
                    <div>
                      <label className={`block text-sm font-bold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        Work Email Address or User ID
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-600 dark:text-slate-300">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                          </svg>
                        </div>
                        <input
                          type="text"
                          required
                          value={loginIdentifier}
                          onChange={(e) => setLoginIdentifier(e.target.value)}
                          placeholder="john@freematch.ai or user1"
                          className={`w-full pl-10 pr-4 py-3 border rounded-2xl text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all ${
                            isDark 
                              ? 'bg-[#09142e]/90 text-white border-slate-700/80 placeholder-slate-400' 
                              : 'bg-slate-50 text-slate-900 border-slate-300 placeholder-slate-400'
                          }`}
                        />
                      </div>
                    </div>

                    {/* Sign In Security Password Field with View Password Toggle */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className={`block text-sm font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                          Security Password
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setResetEmail(loginIdentifier || '');
                            setNewPassword('');
                            setConfirmPassword('');
                            setMessage(null);
                            setMode('forgot-password');
                          }}
                          className="text-xs font-semibold text-blue-500 hover:text-blue-600 transition-colors cursor-pointer"
                        >
                          Forgot Password?
                        </button>
                      </div>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-600 dark:text-slate-300">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                          </svg>
                        </div>
                        <input
                          type={showLoginPassword ? 'text' : 'password'}
                          required
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="••••••••••••"
                          className={`w-full pl-10 pr-11 py-3 border rounded-2xl text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all ${
                            isDark 
                              ? 'bg-[#09142e]/90 text-white border-slate-700/80 placeholder-slate-400' 
                              : 'bg-slate-50 text-slate-900 border-slate-300 placeholder-slate-400'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPassword(!showLoginPassword)}
                          className="absolute inset-y-0 right-0 pr-3.5 flex items-center cursor-pointer"
                          title={showLoginPassword ? "Hide Password" : "View Password"}
                        >
                          {renderEyeIcon(showLoginPassword)}
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {/* Terms Checkbox */}
                {mode === 'register' && (
                  <div className="flex items-start space-x-3 pt-1 pb-1">
                    <input
                      type="checkbox"
                      id="terms-checkbox"
                      checked={agreeTerms}
                      onChange={(e) => setAgreeTerms(e.target.checked)}
                      required
                      className={`mt-0.5 w-4 h-4 rounded border-slate-400 text-blue-600 focus:ring-blue-500 cursor-pointer ${
                        isDark ? 'bg-[#081024]' : 'bg-white'
                      }`}
                    />
                    <label htmlFor="terms-checkbox" className={`text-xs leading-snug cursor-pointer select-none ${isDark ? 'text-slate-600 dark:text-slate-300' : 'text-slate-600'}`}>
                      I agree to the <button type="button" onClick={() => setActivePolicyModal('terms')} className="text-blue-500 hover:underline font-semibold cursor-pointer">Terms of Service</button> and <button type="button" onClick={() => setActivePolicyModal('privacy')} className="text-blue-500 hover:underline font-semibold cursor-pointer">Privacy Policy</button> regarding my professional data processing.
                    </label>
                  </div>
                )}

                {/* Primary Action Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#0d5be1] hover:bg-blue-600 text-white font-bold py-3.5 px-4 rounded-2xl transition-all duration-200 shadow-[0_0_25px_rgba(13,91,225,0.4)] flex items-center justify-center space-x-2 text-sm cursor-pointer active:scale-[0.99] mt-6"
                >
                  <span>{loading ? 'Processing...' : mode === 'register' ? 'Initialize Profile' : 'Sign In'}</span>
                  {!loading && (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  )}
                </button>
              </form>

              {/* Bottom Switch Account Mode Link */}
              <div className={`mt-8 text-center text-xs ${isDark ? 'text-slate-600 dark:text-slate-300' : 'text-slate-700 dark:text-slate-300'}`}>
                {mode === 'register' ? (
                  <>
                    Already part of the network?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setMessage(null);
                        if (onNavigate) onNavigate('login');
                      }}
                      className="font-bold text-blue-500 hover:text-blue-600 hover:underline cursor-pointer ml-1"
                    >
                      Log In
                    </button>
                  </>
                ) : (
                  <>
                    New to FREEMATCH?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('register');
                        setMessage(null);
                        if (onNavigate) onNavigate('register');
                      }}
                      className="font-bold text-blue-500 hover:text-blue-600 hover:underline cursor-pointer ml-1"
                    >
                      Create Account
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

        </div>

        {/* Right Panel Footer Links */}
        <div className={`w-full flex items-center justify-center space-x-6 text-xs font-medium pt-6 border-t mt-auto ${
          isDark ? 'border-slate-900 text-slate-700 dark:text-slate-300' : 'border-slate-200 text-slate-600 dark:text-slate-300'
        }`}>
          <button type="button" onClick={() => setActivePolicyModal('privacy')} className="hover:text-blue-500 transition-colors cursor-pointer">Privacy Policy</button>
          <button type="button" onClick={() => setActivePolicyModal('terms')} className="hover:text-blue-500 transition-colors cursor-pointer">Terms of Service</button>
          <button type="button" onClick={() => setActivePolicyModal('security')} className="hover:text-blue-500 transition-colors cursor-pointer">Security Overview</button>
        </div>
      </div>

      {/* Policy Modal Overlay */}
      {activePolicyModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className={`rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl relative border animate-in fade-in zoom-in-95 duration-150 ${
            isDark ? 'bg-[#081024] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <button
              onClick={() => setActivePolicyModal(null)}
              className={`absolute top-5 right-5 p-1.5 rounded-xl transition-colors cursor-pointer ${
                isDark ? 'text-slate-600 dark:text-slate-300 hover:text-white hover:bg-slate-800' : 'text-slate-600 dark:text-slate-300 hover:text-slate-700 hover:bg-slate-100'
              }`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            {activePolicyModal === 'privacy' && (
              <div>
                <div className="flex items-center space-x-3 mb-4">
                  <div className="p-2.5 bg-blue-600/20 text-blue-500 border border-blue-500/30 rounded-2xl">
                    🔒
                  </div>
                  <h3 className={`editorial-modal-title ${isDark ? 'text-white' : 'text-slate-900'}`}>Privacy Policy</h3>
                </div>
                <p className={`text-xs sm:text-sm mb-4 leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  GigMatrix ("FreeMatch AI") is committed to protecting your personal and professional data. This Privacy Policy governs data collection, NLP analysis, and milestone tracking.
                </p>
                <div className={`p-4 rounded-xl border text-xs leading-relaxed space-y-2.5 mb-6 max-h-60 overflow-y-auto ${
                  isDark 
                    ? 'bg-blue-950/30 border-blue-800/50 text-slate-300' 
                    : 'bg-blue-50/80 border-blue-200 text-slate-700'
                }`}>
                  <p><strong>1. Data Collection:</strong> We collect account details (email, role, name), GitHub repository links, and skill parameters strictly to power AI skill matching and sprint milestone verification.</p>
                  <p><strong>2. NLP Model Analysis:</strong> Text submitted in job descriptions and developer profiles is processed via spaCy and Transformer embeddings. Data is never sold to third parties or used for external AI training.</p>
                  <p><strong>3. Financial Data & Escrow:</strong> Payment credentials are processed directly via PCI-DSS compliant Stripe and Razorpay SDKs. FreeMatch AI never stores raw credit card details.</p>
                  <p><strong>4. User Rights (GDPR / CCPA):</strong> Users reserve full rights to request complete data export or account deletion by emailing <span className="text-blue-500 font-semibold">kkabhilash30@gmail.com</span>.</p>
                </div>
                <div className="flex justify-end">
                  <button
                    onClick={() => setActivePolicyModal(null)}
                    className="px-5 py-2.5 bg-[#0d5be1] hover:bg-blue-600 text-white rounded-xl text-sm font-bold shadow-xs cursor-pointer"
                  >
                    Close Privacy Policy
                  </button>
                </div>
              </div>
            )}

            {activePolicyModal === 'terms' && (
              <div>
                <div className="flex items-center space-x-3 mb-4">
                  <div className="p-2.5 bg-blue-600/20 text-blue-500 border border-blue-500/30 rounded-2xl">
                    📜
                  </div>
                  <h3 className={`editorial-modal-title ${isDark ? 'text-white' : 'text-slate-900'}`}>Terms of Service</h3>
                </div>
                <p className={`text-xs sm:text-sm mb-4 leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  By registering or using the FreeMatch AI platform operated by GigMatrix, you agree to comply with the following operational terms.
                </p>
                <div className={`p-4 rounded-xl border text-xs leading-relaxed space-y-2.5 mb-6 max-h-60 overflow-y-auto ${
                  isDark 
                    ? 'bg-blue-950/30 border-blue-800/50 text-slate-300' 
                    : 'bg-blue-50/80 border-blue-200 text-slate-700'
                }`}>
                  <p><strong>1. Marketplace Obligations:</strong> Clients agree to post clear job specifications and fund agreed milestone escrows. Freelancers agree to provide authentic skill portfolios and maintain active development logs.</p>
                  <p><strong>2. AI Scrum Master Tracking:</strong> Freelancers consent to automated GitHub commit verification for sprint progress tracking. Verified commits release milestone funds into escrow holding.</p>
                  <p><strong>3. Anti-Fraud & PyTorch Monitoring:</strong> Rating manipulation, spam proposals, or fake milestone submissions will result in immediate account suspension by our automated fraud detection system.</p>
                  <p><strong>4. Intellectual Property:</strong> Ownership of code and assets transfers fully to the Client upon final milestone payout clearance.</p>
                </div>
                <div className="flex justify-end">
                  <button
                    onClick={() => setActivePolicyModal(null)}
                    className="px-5 py-2.5 bg-[#0d5be1] hover:bg-blue-600 text-white rounded-xl text-sm font-bold shadow-xs cursor-pointer"
                  >
                    Accept & Close
                  </button>
                </div>
              </div>
            )}

            {activePolicyModal === 'security' && (
              <div>
                <div className="flex items-center space-x-3 mb-4">
                  <div className="p-2.5 bg-blue-600/20 text-blue-500 border border-blue-500/30 rounded-2xl">
                    🛡
                  </div>
                  <h3 className={`editorial-modal-title ${isDark ? 'text-white' : 'text-slate-900'}`}>Security Overview</h3>
                </div>
                <p className={`text-sm mb-4 leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  FreeMatch AI incorporates enterprise-grade SSL/TLS 256-bit encryption, tokenized OAuth 2.0 authentication, and PyTorch-based fraud detection to safeguard platform communications.
                </p>
                <div className={`p-3.5 rounded-xl border text-xs leading-relaxed mb-6 ${
                  isDark 
                    ? 'bg-blue-950/40 border-blue-800/50 text-blue-300 font-mono' 
                    : 'bg-blue-50/90 border-blue-200 text-blue-950 font-semibold'
                }`}>
                  • 256-bit SSL/TLS end-to-end data encryption.<br />
                  • Stripe & Razorpay PCI-DSS compliant payment gateways.<br />
                  • Automated PyTorch anomaly detection for ratings & milestone escrow.
                </div>
                <div className="flex justify-end">
                  <button
                    onClick={() => setActivePolicyModal(null)}
                    className="px-5 py-2.5 bg-[#0d5be1] hover:bg-blue-600 text-white rounded-xl text-sm font-bold shadow-xs cursor-pointer"
                  >
                    Close Security Overview
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
};

export default Login;
