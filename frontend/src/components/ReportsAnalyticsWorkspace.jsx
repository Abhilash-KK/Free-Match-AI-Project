/* eslint-disable */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import Chart from 'chart.js/auto';
import {
  BarChart3,
  Download,
  RefreshCw,
  Filter,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Users,
  Calendar,
  TrendingUp,
} from 'lucide-react';

const BACKEND_URL = (
  process.env.REACT_APP_BACKEND_URL ||
  process.env.REACT_APP_API_URL ||
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1'
    ? 'https://freematch-ai-backend.onrender.com'
    : 'http://localhost:8000')
).replace(/\/api\/?$/, '');

const ChartCanvas = ({ type, data, options, height = 240 }) => {
  const canvasRef = useRef(null);
  const chartInstanceRef = useRef(null);

  useEffect(() => {
    if (!canvasRef.current) return undefined;
    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
      chartInstanceRef.current = null;
    }
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return undefined;

    chartInstanceRef.current = new Chart(ctx, {
      type,
      data,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        ...options,
      },
    });

    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
        chartInstanceRef.current = null;
      }
    };
  }, [type, data, options]);

  return (
    <div style={{ height: `${height}px`, position: 'relative' }}>
      <canvas ref={canvasRef} />
    </div>
  );
};

const ReportsAnalyticsWorkspace = ({
  userSession,
  assignedProjects = [],
  workspaceProjectId = null,
  onSelectProjectId,
  onToast,
}) => {
  const activeProjectId = workspaceProjectId || (assignedProjects[0]?.id ?? null);

  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingType, setDownloadingType] = useState('');

  // Filters
  const [sprintId, setSprintId] = useState('all');
  const [freelancerId, setFreelancerId] = useState('all');
  const [taskStatus, setTaskStatus] = useState('all');
  const [priority, setPriority] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [activeReportView, setActiveReportView] = useState('overview'); // 'overview' | 'sprints' | 'freelancers' | 'tasks'

  const buildFilterParams = useCallback(() => {
    const params = new URLSearchParams();
    if (sprintId !== 'all') params.set('sprint_id', sprintId);
    if (freelancerId !== 'all') params.set('freelancer_id', freelancerId);
    if (taskStatus !== 'all') params.set('status', taskStatus);
    if (priority !== 'all') params.set('priority', priority);
    if (startDate) params.set('start_date', startDate);
    if (endDate) params.set('end_date', endDate);
    return params;
  }, [sprintId, freelancerId, taskStatus, priority, startDate, endDate]);

  const fetchReportData = useCallback(async () => {
    if (!userSession?.token) {
      setError('Authentication token missing. Please sign in again.');
      setLoading(false);
      return;
    }
    if (!activeProjectId) {
      setReportData(null);
      setLoading(false);
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setError('End date cannot be earlier than start date.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const qs = buildFilterParams().toString();
      const url = `${BACKEND_URL}/api/scrum-master/projects/${activeProjectId}/reports/summary/${qs ? `?${qs}` : ''}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${userSession.token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || data.detail || 'Unable to load project reports.');
        setReportData(null);
      } else {
        setReportData(data);
      }
    } catch (err) {
      setError('Network error loading reports and analytics.');
    } finally {
      setLoading(false);
    }
  }, [userSession?.token, activeProjectId, startDate, endDate, buildFilterParams]);

  useEffect(() => {
    fetchReportData();
  }, [fetchReportData]);

  const handleResetFilters = () => {
    setSprintId('all');
    setFreelancerId('all');
    setTaskStatus('all');
    setPriority('all');
    setStartDate('');
    setEndDate('');
  };

  const handleDownloadPdf = async (reportType) => {
    if (!activeProjectId || !userSession?.token) return;
    if (startDate && endDate && endDate < startDate) {
      onToast?.({ message: 'End date cannot be earlier than start date.', type: 'error' });
      return;
    }
    setDownloadingType(reportType);
    try {
      const params = buildFilterParams();
      params.set('report_type', reportType);
      const url = `${BACKEND_URL}/api/scrum-master/projects/${activeProjectId}/reports/pdf/?${params.toString()}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${userSession.token}` },
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        onToast?.({ message: errData.error || 'Failed to generate PDF report.', type: 'error' });
        return;
      }
      const blob = await res.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `FreeMatch_AI_${reportType}_report_proj_${activeProjectId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);
      onToast?.({ message: `Downloaded ${reportType} PDF report.`, type: 'success' });
    } catch (err) {
      onToast?.({ message: 'Network error downloading PDF report.', type: 'error' });
    } finally {
      setDownloadingType('');
    }
  };

  const projSum = reportData?.project_summary;
  const sprintSum = reportData?.sprint_summary;
  const taskAn = reportData?.task_analytics;
  const sprintsList = reportData?.sprints || [];
  const freelancersList = reportData?.freelancer_performance || [];
  const trendsList = reportData?.activity_trends || [];
  const tasksList = reportData?.tasks || [];
  const meetingsList = reportData?.meetings || [];

  const statusChartData = {
    labels: (taskAn?.status_distribution || []).map((s) => s.label),
    datasets: [
      {
        label: 'Tasks',
        data: (taskAn?.status_distribution || []).map((s) => s.count),
        backgroundColor: ['#94a3b8', '#2563eb', '#6366f1', '#e11d48', '#10b981'],
        borderRadius: 8,
      },
    ],
  };

  const priorityChartData = {
    labels: (taskAn?.priority_distribution || []).map((p) => p.label),
    datasets: [
      {
        label: 'Tasks by Priority',
        data: (taskAn?.priority_distribution || []).map((p) => p.count),
        backgroundColor: ['#cbd5e1', '#3b82f6', '#f59e0b', '#e11d48'],
        borderRadius: 8,
      },
    ],
  };

  const sprintCompletionChartData = {
    labels: (taskAn?.sprint_wise_completion || []).map((s) => s.sprint_name),
    datasets: [
      {
        label: 'Completion %',
        data: (taskAn?.sprint_wise_completion || []).map((s) => s.completion_percentage),
        backgroundColor: '#4f46e5',
        borderRadius: 8,
      },
    ],
  };

  const trendsChartData = {
    labels: trendsList.map((t) => t.date),
    datasets: [
      {
        label: 'Tasks Created',
        data: trendsList.map((t) => t.tasks_created),
        borderColor: '#2563eb',
        backgroundColor: 'rgba(37, 99, 235, 0.12)',
        tension: 0.3,
        fill: true,
      },
      {
        label: 'Tasks Completed',
        data: trendsList.map((t) => t.tasks_completed),
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.12)',
        tension: 0.3,
        fill: true,
      },
      {
        label: 'Updates & Meetings',
        data: trendsList.map((t) => (t.task_updates || 0) + (t.meetings_count || 0)),
        borderColor: '#f59e0b',
        tension: 0.3,
      },
    ],
  };

  return (
    <div className="p-4 sm:p-8 space-y-6">
      {/* Header & PDF Download Actions */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h2 className="editorial-page-title text-slate-900 flex items-center gap-2.5">
            <BarChart3 className="w-6 h-6 text-blue-600" />
            <span>Reports &amp; Progress Analytics</span>
          </h2>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Factual project, sprint, and contracted-freelancer metrics compiled from live database records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {assignedProjects.length > 0 && (
            <select
              value={activeProjectId || ''}
              onChange={(e) => {
                onSelectProjectId?.(Number(e.target.value));
                handleResetFilters();
              }}
              className="px-3.5 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white text-slate-800"
            >
              {assignedProjects.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={fetchReportData}
            className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
            title="Refresh Reports"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {activeProjectId && (
            <>
              <button
                type="button"
                onClick={() => handleDownloadPdf('project')}
                disabled={Boolean(downloadingType)}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloadingType === 'project' ? 'Generating...' : 'Project PDF'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadPdf('sprint')}
                disabled={Boolean(downloadingType)}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloadingType === 'sprint' ? 'Generating...' : 'Sprint PDF'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadPdf('freelancer')}
                disabled={Boolean(downloadingType)}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloadingType === 'freelancer' ? 'Generating...' : 'Freelancer PDF'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {assignedProjects.length === 0 ? (
        <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center space-y-2">
          <BarChart3 className="w-10 h-10 text-slate-400 mx-auto" />
          <p className="text-sm font-extrabold text-slate-800">No assigned projects</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Analytics and downloadable PDF reports unlock once an Administrator assigns an approved project to your account.
          </p>
        </div>
      ) : (
        <>
          {/* Filter Controls */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5" />
                <span>Report &amp; Date Filters</span>
              </span>
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
              <select
                value={sprintId}
                onChange={(e) => setSprintId(e.target.value)}
                className="p-2 border border-slate-200 rounded-xl font-bold bg-white"
              >
                <option value="all">All Sprints</option>
                {sprintsList.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>

              <select
                value={freelancerId}
                onChange={(e) => setFreelancerId(e.target.value)}
                className="p-2 border border-slate-200 rounded-xl font-bold bg-white"
              >
                <option value="all">All Contracted Freelancers</option>
                {(projSum?.freelancers || []).filter((f) => f.id).map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>

              <select
                value={taskStatus}
                onChange={(e) => setTaskStatus(e.target.value)}
                className="p-2 border border-slate-200 rounded-xl font-bold bg-white"
              >
                <option value="all">All Statuses</option>
                {['To Do', 'In Progress', 'Under Review', 'Blocked', 'Done'].map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>

              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="p-2 border border-slate-200 rounded-xl font-bold bg-white"
              >
                <option value="all">All Priorities</option>
                {['Low', 'Medium', 'High', 'Critical'].map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>

              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                title="Start Date"
                className="p-2 border border-slate-200 rounded-xl font-bold bg-white"
              />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                title="End Date"
                className="p-2 border border-slate-200 rounded-xl font-bold bg-white"
              />
            </div>
          </div>

          {error ? (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
              {error}
            </div>
          ) : loading && !reportData ? (
            <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center text-xs font-semibold text-slate-500">
              Compiling real-time reports and analytics...
            </div>
          ) : reportData && (
            <>
              {/* Overview KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-1">
                  <p className="text-[11px] font-extrabold uppercase text-slate-500">Overall Progress</p>
                  <p className="text-3xl font-black text-blue-600">{projSum?.overall_progress ?? 0}%</p>
                  <p className="text-[11px] text-slate-500 font-semibold">Scrum Tasks: {projSum?.scrum_task_completion_percentage ?? 0}%</p>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-1">
                  <p className="text-[11px] font-extrabold uppercase text-slate-500">Sprints</p>
                  <p className="text-3xl font-black text-indigo-600">{sprintSum?.total_sprints ?? 0}</p>
                  <p className="text-[11px] text-slate-500 font-semibold">
                    {sprintSum?.active_sprints ?? 0} active • {sprintSum?.completed_sprints ?? 0} done • {sprintSum?.planned_sprints ?? 0} planned
                  </p>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-1">
                  <p className="text-[11px] font-extrabold uppercase text-slate-500">Scrum Tasks</p>
                  <p className="text-3xl font-black text-slate-900">{taskAn?.total ?? 0}</p>
                  <p className="text-[11px] text-slate-500 font-semibold">
                    {taskAn?.done ?? 0} completed • {taskAn?.pending ?? 0} pending
                  </p>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-1">
                  <p className="text-[11px] font-extrabold uppercase text-slate-500">Blocked &amp; Overdue</p>
                  <p className="text-3xl font-black text-rose-600">
                    {(taskAn?.blocked ?? 0) + (taskAn?.overdue ?? 0)}
                  </p>
                  <p className="text-[11px] text-slate-500 font-semibold">
                    {taskAn?.blocked ?? 0} blocked • {taskAn?.overdue ?? 0} overdue
                  </p>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-1">
                  <p className="text-[11px] font-extrabold uppercase text-slate-500">Project Team</p>
                  <p className="text-3xl font-black text-emerald-600">{projSum?.active_team_members_count ?? 1}</p>
                  <p className="text-[11px] text-slate-500 font-semibold">
                    Client: {projSum?.client?.name || 'Client'}
                  </p>
                </div>
              </div>

              {/* Chart.js Analytics Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-3">
                  <h3 className="text-sm font-extrabold text-slate-900">Task Status Distribution</h3>
                  {(taskAn?.total ?? 0) === 0 ? (
                    <div className="h-[240px] flex items-center justify-center text-xs text-slate-400 font-semibold">
                      No task records match current filters.
                    </div>
                  ) : (
                    <ChartCanvas
                      type="doughnut"
                      data={statusChartData}
                      options={{ plugins: { legend: { position: 'bottom' } } }}
                    />
                  )}
                </div>

                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-3">
                  <h3 className="text-sm font-extrabold text-slate-900">Task Priority Distribution</h3>
                  {(taskAn?.total ?? 0) === 0 ? (
                    <div className="h-[240px] flex items-center justify-center text-xs text-slate-400 font-semibold">
                      No priority records match current filters.
                    </div>
                  ) : (
                    <ChartCanvas
                      type="bar"
                      data={priorityChartData}
                      options={{
                        plugins: { legend: { display: false } },
                        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
                      }}
                    />
                  )}
                </div>

                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-3">
                  <h3 className="text-sm font-extrabold text-slate-900">Sprint-Wise Completion (%)</h3>
                  {sprintsList.length === 0 ? (
                    <div className="h-[240px] flex items-center justify-center text-xs text-slate-400 font-semibold">
                      No sprints found for current filters.
                    </div>
                  ) : (
                    <ChartCanvas
                      type="bar"
                      data={sprintCompletionChartData}
                      options={{
                        plugins: { legend: { display: false } },
                        scales: { y: { beginAtZero: true, max: 100 } },
                      }}
                    />
                  )}
                </div>

                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-3">
                  <h3 className="text-sm font-extrabold text-slate-900">Project Activity Trends Over Time</h3>
                  {trendsList.length === 0 ? (
                    <div className="h-[240px] flex items-center justify-center text-xs text-slate-400 font-semibold">
                      No dated activity events match current filters.
                    </div>
                  ) : (
                    <ChartCanvas
                      type="line"
                      data={trendsChartData}
                      options={{
                        plugins: { legend: { position: 'bottom' } },
                        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
                      }}
                    />
                  )}
                </div>
              </div>

              {/* Detailed Report Sub-tabs */}
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: 'overview', label: 'Project & Milestones' },
                      { id: 'sprints', label: `Sprint Reports (${sprintsList.length})` },
                      { id: 'freelancers', label: `Freelancer Performance (${freelancersList.length})` },
                      { id: 'tasks', label: `Filtered Tasks (${tasksList.length})` },
                      { id: 'meetings', label: `Meetings (${meetingsList.length})` },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveReportView(tab.id)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                          activeReportView === tab.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] font-semibold text-slate-400">
                    Generated: {reportData.generated_at_display}
                  </span>
                </div>

                {activeReportView === 'overview' && (
                  <div className="space-y-4 text-xs">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200/70">
                      <div>
                        <p className="text-[11px] font-bold text-slate-500">Client</p>
                        <p className="font-extrabold text-slate-900">{projSum?.client?.name || 'Client'}</p>
                        <p className="text-[11px] text-slate-500">{projSum?.client?.email}</p>
                      </div>
                      <div>
                        <p className="text-[11px] font-bold text-slate-500">Project Status</p>
                        <p className="font-extrabold text-slate-900">{projSum?.status}</p>
                        <p className="text-[11px] text-slate-500">Budget: {projSum?.budget}</p>
                      </div>
                      <div>
                        <p className="text-[11px] font-bold text-slate-500">Start &amp; Expected Completion</p>
                        <p className="font-extrabold text-slate-900">{projSum?.created_at_display || '-'}</p>
                        <p className="text-[11px] text-slate-500">Target: {projSum?.expected_completion || projSum?.duration}</p>
                      </div>
                      <div>
                        <p className="text-[11px] font-bold text-slate-500">Assigned Since</p>
                        <p className="font-extrabold text-slate-900">{projSum?.assigned_at_display}</p>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-600 font-extrabold uppercase">
                            <th className="pb-2.5">#</th>
                            <th className="pb-2.5">Milestone</th>
                            <th className="pb-2.5">Amount</th>
                            <th className="pb-2.5">Due Date</th>
                            <th className="pb-2.5">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-semibold">
                          {(projSum?.milestones || []).length === 0 ? (
                            <tr>
                              <td colSpan="5" className="py-6 text-center text-slate-400">No contract milestones on this project.</td>
                            </tr>
                          ) : (
                            projSum.milestones.map((m) => (
                              <tr key={m.id}>
                                <td className="py-3">{m.milestone_number}</td>
                                <td className="py-3 text-slate-900 font-bold">{m.title}</td>
                                <td className="py-3">{m.amount}</td>
                                <td className="py-3 text-slate-500">{m.due_date || '-'}</td>
                                <td className="py-3">
                                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-slate-100 text-slate-700">
                                    {m.status}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {activeReportView === 'sprints' && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-600 font-extrabold uppercase">
                          <th className="pb-2.5">Sprint</th>
                          <th className="pb-2.5">Period</th>
                          <th className="pb-2.5">Status</th>
                          <th className="pb-2.5">Total</th>
                          <th className="pb-2.5">Done</th>
                          <th className="pb-2.5">In Prog.</th>
                          <th className="pb-2.5">Blocked</th>
                          <th className="pb-2.5">Overdue</th>
                          <th className="pb-2.5">Done In Period</th>
                          <th className="pb-2.5">Completion</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-semibold">
                        {sprintsList.length === 0 ? (
                          <tr>
                            <td colSpan="10" className="py-6 text-center text-slate-400">No sprints match the selected filters.</td>
                          </tr>
                        ) : (
                          sprintsList.map((sp) => (
                            <tr key={sp.id}>
                              <td className="py-3">
                                <p className="font-extrabold text-slate-900">{sp.name}</p>
                                {sp.objective && <p className="text-[11px] text-slate-500 line-clamp-1">{sp.objective}</p>}
                              </td>
                              <td className="py-3 text-slate-500 whitespace-nowrap">{sp.start_date} &rarr; {sp.end_date}</td>
                              <td className="py-3">
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-indigo-50 text-indigo-700">{sp.status}</span>
                              </td>
                              <td className="py-3">{sp.total_tasks}</td>
                              <td className="py-3 text-emerald-700">{sp.completed_tasks}</td>
                              <td className="py-3 text-blue-700">{sp.in_progress_tasks}</td>
                              <td className="py-3 text-rose-700">{sp.blocked_tasks}</td>
                              <td className="py-3 text-amber-700">{sp.overdue_tasks}</td>
                              <td className="py-3">{sp.tasks_completed_in_period}</td>
                              <td className="py-3 font-black text-slate-900">{sp.completion_percentage}%</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {activeReportView === 'freelancers' && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-600 font-extrabold uppercase">
                          <th className="pb-2.5">Freelancer</th>
                          <th className="pb-2.5">Contract</th>
                          <th className="pb-2.5">Assigned</th>
                          <th className="pb-2.5">Completed</th>
                          <th className="pb-2.5">In Progress</th>
                          <th className="pb-2.5">Blocked</th>
                          <th className="pb-2.5">Overdue</th>
                          <th className="pb-2.5">Updates</th>
                          <th className="pb-2.5">Completion %</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-semibold">
                        {freelancersList.length === 0 ? (
                          <tr>
                            <td colSpan="9" className="py-6 text-center text-slate-400">No contracted freelancers or matching task records.</td>
                          </tr>
                        ) : (
                          freelancersList.map((fl) => (
                            <tr key={fl.freelancer_id}>
                              <td className="py-3">
                                <p className="font-extrabold text-slate-900">{fl.name}</p>
                                <p className="text-[11px] text-slate-500">@{fl.user_id} • {fl.title}</p>
                              </td>
                              <td className="py-3">{fl.contract_status}</td>
                              <td className="py-3">{fl.assigned_tasks}</td>
                              <td className="py-3 text-emerald-700">{fl.completed_tasks}</td>
                              <td className="py-3 text-blue-700">{fl.in_progress_tasks}</td>
                              <td className="py-3 text-rose-700">{fl.blocked_tasks}</td>
                              <td className="py-3 text-amber-700">{fl.overdue_tasks}</td>
                              <td className="py-3">{fl.updates_count}</td>
                              <td className="py-3 font-black text-slate-900">{fl.completion_percentage}%</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {activeReportView === 'tasks' && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-600 font-extrabold uppercase">
                          <th className="pb-2.5">Title</th>
                          <th className="pb-2.5">Sprint</th>
                          <th className="pb-2.5">Assignee</th>
                          <th className="pb-2.5">Priority</th>
                          <th className="pb-2.5">Status</th>
                          <th className="pb-2.5">Due Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-semibold">
                        {tasksList.length === 0 ? (
                          <tr>
                            <td colSpan="6" className="py-6 text-center text-slate-400">No tasks match the selected filters.</td>
                          </tr>
                        ) : (
                          tasksList.map((t) => (
                            <tr key={t.id}>
                              <td className="py-3 font-extrabold text-slate-900">{t.title}</td>
                              <td className="py-3 text-indigo-700">{t.sprint_name}</td>
                              <td className="py-3">{t.assigned_freelancer_name}</td>
                              <td className="py-3">{t.priority}</td>
                              <td className="py-3">
                                <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                                  t.status === 'Done'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : t.status === 'Blocked' || t.is_overdue
                                    ? 'bg-rose-50 text-rose-700'
                                    : 'bg-slate-100 text-slate-700'
                                }`}>
                                  {t.status}{t.is_overdue ? ' (Overdue)' : ''}
                                </span>
                              </td>
                              <td className="py-3 text-slate-500">{t.due_date || '-'}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {activeReportView === 'meetings' && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-600 font-extrabold uppercase">
                          <th className="pb-2.5">Meeting</th>
                          <th className="pb-2.5">Type</th>
                          <th className="pb-2.5">Date</th>
                          <th className="pb-2.5">Actual Start</th>
                          <th className="pb-2.5">Actual End</th>
                          <th className="pb-2.5">Duration</th>
                          <th className="pb-2.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-semibold">
                        {meetingsList.length === 0 ? (
                          <tr>
                            <td colSpan="7" className="py-6 text-center text-slate-400">No meetings match the selected filters.</td>
                          </tr>
                        ) : (
                          meetingsList.map((mt) => (
                            <tr key={mt.id}>
                              <td className="py-3 font-extrabold text-slate-900">{mt.title}</td>
                              <td className="py-3 text-slate-600">{mt.meeting_type}</td>
                              <td className="py-3 text-slate-500 whitespace-nowrap">{mt.meeting_date || '-'}</td>
                              <td className="py-3 text-slate-700 whitespace-nowrap">{mt.actual_start_display || mt.scheduled_start || '-'}</td>
                              <td className="py-3 text-slate-700 whitespace-nowrap">{mt.actual_end_display || '-'}</td>
                              <td className="py-3 font-extrabold text-indigo-700 whitespace-nowrap">{mt.actual_duration_display || '-'}</td>
                              <td className="py-3">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                                    mt.status === 'Completed'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : mt.status === 'Ongoing'
                                      ? 'bg-blue-50 text-blue-700'
                                      : mt.status === 'Cancelled'
                                      ? 'bg-rose-50 text-rose-700'
                                      : 'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  {mt.status}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default ReportsAnalyticsWorkspace;
