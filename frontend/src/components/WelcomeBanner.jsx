/* eslint-disable */
import React from 'react';

const WelcomeBanner = ({ 
  userSession, 
  defaultUsername = 'user', 
  greeting = 'Good evening,',
  subtitle = "Here's an overview of your projects, hiring activity, and payments.",
  actionButton = null 
}) => {
  const fullName = [userSession?.first_name, userSession?.last_name].filter(Boolean).join(' ').trim();
  const sessionName = (userSession?.name || '').trim();
  const userDisplayName =
    (sessionName && !sessionName.includes('@') ? sessionName : '') ||
    fullName ||
    (userSession?.user_id && !String(userSession.user_id).includes('@') ? userSession.user_id : '') ||
    (userSession?.username && !String(userSession.username).includes('@') ? userSession.username : '') ||
    sessionName ||
    userSession?.user_id ||
    userSession?.username ||
    defaultUsername ||
    'User';

  return (
    <div className="bg-gradient-to-r from-blue-50/80 via-white to-blue-50/40 rounded-3xl p-7 border border-blue-100/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden">
      {/* Decorative background glow shape */}
      <div className="absolute right-0 top-0 w-96 h-96 bg-blue-400/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>

      <div className="space-y-1 z-10">
        <p className="text-xs font-bold text-slate-500">{greeting}</p>
        <h2 className="editorial-page-title text-slate-900 flex items-center gap-2">
          <span>{userDisplayName}</span>
        </h2>
        {subtitle && (
          <p className="text-xs sm:text-sm text-slate-500 font-medium">
            {subtitle}
          </p>
        )}
      </div>

      {actionButton && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 z-10">
          {actionButton}
        </div>
      )}
    </div>
  );
};

export default WelcomeBanner;
