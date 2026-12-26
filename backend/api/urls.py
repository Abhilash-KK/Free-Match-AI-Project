from django.urls import path
from . import views

urlpatterns = [
    path('', views.health_check, name='api_root'),
    path('health/', views.health_check, name='health_check'),
    path('auth/register/', views.register_user, name='register_user'),
    path('auth/login/', views.login_user, name='login_user'),
    path('reviews/', views.get_reviews, name='get_reviews'),
    path('reviews/submit/', views.submit_review, name='submit_review'),
    path('contact/submit/', views.submit_contact, name='submit_contact'),
    path('projects/', views.projects_api, name='projects_api'),
    path('projects/<str:project_id>/document/', views.serve_project_document_file_api, name='serve_project_document_file_by_project_api'),
    path('projects/<str:pk>/', views.project_detail_api, name='project_detail_api'),
    path('saved-freelancers/', views.saved_freelancers_api, name='saved_freelancers_api'),
    path('hire-freelancer/', views.hire_freelancer_api, name='hire_freelancer_api'),
    path('sprint-tasks/', views.sprint_tasks_api, name='sprint_tasks_api'),
    path('sprint-tasks/<int:pk>/', views.sprint_tasks_api, name='sprint_tasks_detail_api'),
    path('notifications/', views.get_notifications, name='get_notifications'),
    path('notifications/create/', views.create_notification, name='create_notification'),
    path('notifications/<int:pk>/read/', views.mark_notification_read, name='mark_notification_read'),
    path('notifications/<int:pk>/delete/', views.delete_notification, name='delete_notification'),
    path('notifications/<int:pk>/', views.delete_notification, name='delete_notification_direct'),
    path('notifications/read-all/', views.mark_all_read, name='mark_all_read'),
    path('notifications/clear-all/', views.clear_all_notifications, name='clear_all_notifications'),
    path('contracts/', views.get_contracts, name='get_contracts'),
    path('contracts/create/', views.create_contract, name='create_contract'),
    path('contracts/<str:pk>/status/', views.update_contract_status, name='update_contract_status'),
    path('contracts/<str:pk>/invoice/', views.download_contract_invoice_pdf, name='download_contract_invoice_pdf'),
    path('payments/<str:pk>/invoice/', views.download_payment_invoice_pdf, name='download_payment_invoice_pdf'),
    path('contracts/milestones/<int:pk>/status/', views.update_milestone_status_api, name='update_milestone_status_api'),
    path('freelancer-financials/', views.freelancer_financials_api, name='freelancer_financials_api'),
    path('freelancer-financials/withdraw/', views.freelancer_financials_api, name='freelancer_financials_withdraw'),
    path('client-financials/', views.client_financials_api, name='client_financials_api'),
    path('proposals/', views.proposals_api, name='proposals_api'),
    path('messages/', views.get_messages_api, name='get_messages_api'),
    path('messages/send/', views.send_message_api, name='send_message_api'),
    path('messages/mark-read/', views.mark_messages_read_api, name='mark_messages_read_api'),

    # FREELANCER PROFILE PERSISTENCE API ROUTES
    path('user-avatar/', views.user_avatar_api, name='user_avatar_api'),
    path('freelancer-profile/', views.freelancer_profile_detail_api, name='freelancer_profile_detail_api'),
    path('freelancer-skills/', views.freelancer_skills_api, name='freelancer_skills_api'),
    path('freelancer-portfolio/', views.freelancer_portfolio_api, name='freelancer_portfolio_api'),
    path('freelancer-experience/', views.freelancer_experience_api, name='freelancer_experience_api'),
    path('freelancer-education/', views.freelancer_education_api, name='freelancer_education_api'),
    path('freelancer-certifications/', views.freelancer_certifications_api, name='freelancer_certifications_api'),
    path('freelancer-resume/', views.freelancer_resume_api, name='freelancer_resume_api'),
    # ACCOUNT DEACTIVATION & REACTIVATION ROUTES
    path('deactivation-status/', views.deactivation_status_api, name='deactivation_status_api'),
    path('deactivate-account/', views.deactivate_account_api, name='deactivate_account_api'),
    path('reactivate-account/', views.reactivate_account_api, name='reactivate_account_api'),

    # ADMIN DASHBOARD & GOVERNANCE ROUTES
    path('admin-dashboard/', views.admin_dashboard_api, name='admin_dashboard_api'),
    path('admin-dashboard/verify/', views.admin_verify_user_api, name='admin_verify_user_api'),
    path('admin-dashboard/verify-project/', views.admin_verify_project_api, name='admin_verify_project_api'),
    path('admin-dashboard/toggle-user/', views.admin_toggle_user_status_api, name='admin_toggle_user_status_api'),
    path('admin-dashboard/category/', views.categories_api, name='admin_category_api'),
    path('admin-dashboard/skill/', views.admin_skill_api, name='admin_skill_api'),
    path('categories/', views.categories_api, name='categories_api'),

    # FREELANCER KYC & ADMIN IDENTITY VERIFICATION ROUTES
    path('freelancer/identity-verification/', views.freelancer_identity_verification_api, name='freelancer_identity_verification_api'),
    path('admin/identity-verifications/', views.admin_identity_verifications_list_api, name='admin_identity_verifications_list_api'),
    path('admin/identity-verifications/<int:pk>/approve/', views.admin_approve_identity_verification_api, name='admin_approve_identity_verification_api'),
    path('admin/identity-verifications/<int:pk>/reject/', views.admin_reject_identity_verification_api, name='admin_reject_identity_verification_api'),
    path('admin/identity-verifications/<int:pk>/delete/', views.admin_delete_identity_verification_api, name='admin_delete_identity_verification_api'),
    path('identity-verifications/<int:pk>/document/', views.serve_identity_verification_document_api, name='serve_identity_verification_document_api'),
    path('freelancers/<str:user_id>/verification-status/', views.freelancer_public_verification_status_api, name='freelancer_public_verification_status_api'),

    # CLIENT PROJECT DOCUMENT VERIFICATION ROUTES
    path('admin/project-document-verifications/', views.admin_project_document_verifications_list_api, name='admin_project_document_verifications_list_api'),
    path('admin/project-document-verifications/<int:pk>/approve/', views.admin_approve_project_document_verification_api, name='admin_approve_project_document_verification_api'),
    path('admin/project-document-verifications/<int:pk>/reject/', views.admin_reject_project_document_verification_api, name='admin_reject_project_document_verification_api'),
    path('admin/project-document-verifications/<int:pk>/delete/', views.admin_delete_project_document_verification_api, name='admin_delete_project_document_verification_api'),
    path('project-documents/<str:pk>/document/', views.serve_project_document_file_api, name='serve_project_document_file_api'),

    # GLOBAL SEARCH ROUTE
    path('search/', views.global_search_api, name='global_search_api'),

    # PHASE 2 - STAGE 1: SCRUM MASTER ROLE & ADMIN MANAGEMENT ROUTES
    path('admin/scrum-masters/', views.admin_scrum_masters_list_api, name='admin_scrum_masters_list_api'),
    path('admin/scrum-masters/create/', views.admin_create_scrum_master_api, name='admin_create_scrum_master_api'),
    path('admin/scrum-masters/<int:pk>/toggle-status/', views.admin_toggle_scrum_master_status_api, name='admin_toggle_scrum_master_status_api'),
    path('scrum-master/dashboard/', views.scrum_master_dashboard_api, name='scrum_master_dashboard_api'),

    # PHASE 2 - STAGE 2: SCRUM MASTER PROJECT ASSIGNMENT ROUTES
    path('admin/scrum-assignment/projects/', views.admin_scrum_assignment_projects_api, name='admin_scrum_assignment_projects_api'),
    path('admin/projects/<str:project_id>/assign-scrum-master/', views.admin_assign_scrum_master_api, name='admin_assign_scrum_master_api'),
    path('admin/projects/<str:project_id>/release-scrum-master/', views.admin_release_scrum_master_api, name='admin_release_scrum_master_api'),
    path('admin/scrum-assignments/', views.admin_scrum_assignments_list_api, name='admin_scrum_assignments_list_api'),
    path('scrum-master/projects/', views.scrum_master_projects_api, name='scrum_master_projects_api'),
    path('scrum-master/projects/<str:project_id>/', views.scrum_master_project_detail_api, name='scrum_master_project_detail_api'),

    # PHASE 2 - STAGE 3: SCRUM MASTER TEAM, ACTIVITIES & PROJECT COMMUNICATION ROUTES
    path('scrum-master/projects/<str:project_id>/team/', views.scrum_master_project_team_api, name='scrum_master_project_team_api'),
    path('scrum-master/projects/<str:project_id>/activities/', views.scrum_master_project_activities_api, name='scrum_master_project_activities_api'),
    path('scrum-master/projects/<str:project_id>/messages/', views.scrum_master_project_messages_api, name='scrum_master_project_messages_api'),
    path('scrum-master/projects/<str:project_id>/messages/mark-read/', views.scrum_master_mark_messages_read_api, name='scrum_master_mark_messages_read_api'),

    # PHASE 2 - STAGE 4: SPRINT & TASK MANAGEMENT ROUTES
    path('scrum-master/projects/<str:project_id>/sprints/', views.scrum_master_sprints_api, name='scrum_master_sprints_api'),
    path('scrum-master/projects/<str:project_id>/sprints/<int:sprint_id>/', views.scrum_master_sprint_detail_api, name='scrum_master_sprint_detail_api'),
    path('scrum-master/projects/<str:project_id>/tasks/', views.scrum_master_tasks_api, name='scrum_master_tasks_api'),
    path('scrum-master/projects/<str:project_id>/tasks/<int:task_id>/', views.scrum_master_task_detail_api, name='scrum_master_task_detail_api'),
    path('scrum-master/projects/<str:project_id>/tasks/<int:task_id>/updates/', views.scrum_master_task_comment_api, name='scrum_master_task_comment_api'),
    path('freelancer/scrum-tasks/', views.freelancer_scrum_tasks_api, name='freelancer_scrum_tasks_api'),
    path('freelancer/scrum-tasks/<int:task_id>/', views.freelancer_scrum_task_detail_api, name='freelancer_scrum_task_detail_api'),
    path('freelancer/scrum-tasks/<int:task_id>/updates/', views.freelancer_scrum_task_comment_api, name='freelancer_scrum_task_comment_api'),
    path('client/scrum-progress/', views.client_scrum_progress_api, name='client_scrum_progress_api'),
    path('client/scrum-tasks/<int:task_id>/', views.client_scrum_task_detail_api, name='client_scrum_task_detail_api'),

    # PHASE 2 - STAGE 5: MEETING MANAGEMENT & EMBEDDED JITSI MEET ROUTES
    path('scrum-master/projects/<str:project_id>/meetings/', views.scrum_master_meetings_api, name='scrum_master_meetings_api'),
    path('scrum-master/projects/<str:project_id>/meetings/<int:meeting_id>/', views.scrum_master_meeting_detail_api, name='scrum_master_meeting_detail_api'),
    path('scrum-master/projects/<str:project_id>/meetings/<int:meeting_id>/cancel/', views.scrum_master_cancel_meeting_api, name='scrum_master_cancel_meeting_api'),
    path('scrum-master/projects/<str:project_id>/meetings/<int:meeting_id>/end/', views.scrum_master_end_meeting_api, name='scrum_master_end_meeting_api'),
    path('meetings/my/', views.my_meetings_api, name='my_meetings_api'),
    path('meetings/<int:meeting_id>/', views.meeting_detail_api, name='meeting_detail_api'),
    path('meetings/<int:meeting_id>/join/', views.meeting_join_api, name='meeting_join_api'),
    path('meetings/<int:meeting_id>/leave/', views.meeting_leave_api, name='meeting_leave_api'),
    path('meetings/<int:meeting_id>/attendance/', views.meeting_attendance_api, name='meeting_attendance_api'),
    path('meetings/<int:meeting_id>/minutes/', views.meeting_minutes_api, name='meeting_minutes_api'),
    path('meetings/<int:meeting_id>/action-items/', views.meeting_action_items_api, name='meeting_action_items_api'),
    path('meetings/<int:meeting_id>/action-items/<int:item_id>/', views.meeting_action_item_detail_api, name='meeting_action_item_detail_api'),

    # PHASE 2 - STAGE 6: SCRUM MASTER REPORTS, ANALYTICS & PDF ROUTES
    path('scrum-master/projects/<str:project_id>/reports/summary/', views.scrum_master_project_report_summary_api, name='scrum_master_project_report_summary_api'),
    path('scrum-master/projects/<str:project_id>/reports/sprints/', views.scrum_master_sprint_report_api, name='scrum_master_sprint_report_api'),
    path('scrum-master/projects/<str:project_id>/reports/tasks/', views.scrum_master_task_analytics_api, name='scrum_master_task_analytics_api'),
    path('scrum-master/projects/<str:project_id>/reports/freelancers/', views.scrum_master_freelancer_report_api, name='scrum_master_freelancer_report_api'),
    path('scrum-master/projects/<str:project_id>/reports/trends/', views.scrum_master_activity_trends_api, name='scrum_master_activity_trends_api'),
    path('scrum-master/projects/<str:project_id>/reports/pdf/', views.scrum_master_report_pdf_api, name='scrum_master_report_pdf_api'),
]

