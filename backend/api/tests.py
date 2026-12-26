import os
from datetime import timedelta
from django.contrib.auth.models import User
from django.db import IntegrityError
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase
from .models import (
    UserProfile,
    FreelancerProfile,
    Project,
    SkillCategory,
    Contract,
    ContractMilestone,
    Payment,
    SprintTask,
    Message,
    Notification,
    ScrumAssignment,
    Sprint,
    ScrumTask,
    Meeting,
    MeetingAttendance,
    MeetingMinute,
    MeetingActionItem,
    ScrumTaskUpdate,
)


class ScrumMasterStage1Tests(APITestCase):
    def setUp(self):
        self.admin_user = User.objects.create_user(
            username='sysadmin',
            email='sysadmin@freematch.ai',
            password='Password123!',
            first_name='System',
            last_name='Admin',
            is_staff=True,
            is_superuser=True,
        )
        UserProfile.objects.create(user=self.admin_user, role='admin', verified=True)

        self.client_user = User.objects.create_user(
            username='client_one',
            email='client1@freematch.ai',
            password='ClientPass123!',
            first_name='Client',
            last_name='One',
        )
        UserProfile.objects.create(user=self.client_user, role='client')

        self.freelancer_user = User.objects.create_user(
            username='fl_one',
            email='fl1@freematch.ai',
            password='FreelancerPass123!',
            first_name='Freelancer',
            last_name='One',
        )
        UserProfile.objects.create(user=self.freelancer_user, role='freelancer')

    def _login(self, identifier, password, role):
        return self.client.post(
            '/api/auth/login/',
            {'identifier': identifier, 'password': password, 'role': role},
            format='json',
        )

    def test_client_freelancer_admin_login(self):
        res_c = self._login('client1@freematch.ai', 'ClientPass123!', 'client')
        self.assertEqual(res_c.status_code, status.HTTP_200_OK)
        self.assertEqual(res_c.data['user']['role'], 'client')
        self.assertTrue(res_c.data.get('token'))

        res_f = self._login('fl_one', 'FreelancerPass123!', 'freelancer')
        self.assertEqual(res_f.status_code, status.HTTP_200_OK)
        self.assertEqual(res_f.data['user']['role'], 'freelancer')
        self.assertTrue(res_f.data.get('token'))

        res_a = self._login('sysadmin@freematch.ai', 'Password123!', 'admin')
        self.assertEqual(res_a.status_code, status.HTTP_200_OK)
        self.assertEqual(res_a.data['user']['role'], 'admin')
        self.assertTrue(res_a.data.get('token'))

    def test_public_scrum_master_and_admin_registration_rejected(self):
        for bad_role in ['scrum_master', 'Scrum Master', 'scrum-master', 'admin']:
            res = self.client.post(
                '/api/auth/register/',
                {
                    'user_id': f'test_{bad_role}',
                    'email': f'{bad_role}@freematch.ai',
                    'password': 'Password123!',
                    'first_name': 'Test',
                    'last_name': 'User',
                    'role': bad_role,
                },
                format='json',
            )
            self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

        # Client and Freelancer public registration still works
        res_ok = self.client.post(
            '/api/auth/register/',
            {
                'user_id': 'new_client_99',
                'email': 'newclient99@freematch.ai',
                'password': 'Password123!',
                'first_name': 'New',
                'last_name': 'Client',
                'role': 'client',
            },
            format='json',
        )
        self.assertEqual(res_ok.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res_ok.data['user']['role'], 'client')

    def test_unauthorized_users_cannot_access_admin_scrum_master_apis(self):
        # 1. Unauthenticated (even with spoofed user_id=sysadmin) -> 403
        res_anon_list = self.client.get('/api/admin/scrum-masters/?user_id=sysadmin')
        self.assertEqual(res_anon_list.status_code, status.HTTP_403_FORBIDDEN)

        res_anon_create = self.client.post(
            '/api/admin/scrum-masters/create/',
            {
                'user_id': 'sysadmin',
                'first_name': 'Hack',
                'email': 'hack@freematch.ai',
                'password': 'Password123!',
            },
            format='json',
        )
        self.assertEqual(res_anon_create.status_code, status.HTTP_403_FORBIDDEN)

        # 2. Tampered Bearer token -> 403
        self.client.credentials(HTTP_AUTHORIZATION='Bearer invalid.tampered.token')
        res_bad_tok = self.client.get('/api/admin/scrum-masters/')
        self.assertEqual(res_bad_tok.status_code, status.HTTP_403_FORBIDDEN)

        # 3. Client token -> 403
        client_tok = self._login('client_one', 'ClientPass123!', 'client').data['token']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {client_tok}')
        self.assertEqual(self.client.get('/api/admin/scrum-masters/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            self.client.post(
                '/api/admin/scrum-masters/create/',
                {'first_name': 'X', 'user_id': 'x_sm', 'email': 'x@freematch.ai', 'password': 'Password123!'},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # 4. Freelancer token -> 403
        fl_tok = self._login('fl_one', 'FreelancerPass123!', 'freelancer').data['token']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {fl_tok}')
        self.assertEqual(self.client.get('/api/admin/scrum-masters/').status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_create_list_toggle_and_scrum_master_login_flow(self):
        admin_tok = self._login('sysadmin', 'Password123!', 'admin').data['token']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {admin_tok}')

        # Create Scrum Master
        create_res = self.client.post(
            '/api/admin/scrum-masters/create/',
            {
                'first_name': 'Anjali',
                'last_name': 'Nair',
                'user_id': 'anjali_sm',
                'email': 'anjali.sm@freematch.ai',
                'phone': '9876543210',
                'password': 'ScrumPass123!',
                'bio': 'Lead Scrum coordinator',
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        sm_obj = create_res.data['scrum_master']
        self.assertEqual(sm_obj['role'], 'scrum_master')
        self.assertEqual(sm_obj['assigned_projects_count'], 0)
        self.assertEqual(sm_obj['status'], 'Active')

        # List Scrum Masters
        list_res = self.client.get('/api/admin/scrum-masters/')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(list_res.data['summary']['total'], 1)
        self.assertEqual(list_res.data['scrum_masters'][0]['user_id'], 'anjali_sm')

        # Wrong role login for Scrum Master -> 403
        self.client.credentials()
        wrong_role_res = self._login('anjali_sm', 'ScrumPass123!', 'client')
        self.assertEqual(wrong_role_res.status_code, status.HTTP_403_FORBIDDEN)

        # Valid Scrum Master login -> 200
        sm_login = self._login('anjali.sm@freematch.ai', 'ScrumPass123!', 'scrum_master')
        self.assertEqual(sm_login.status_code, status.HTTP_200_OK)
        self.assertEqual(sm_login.data['user']['role'], 'scrum_master')
        sm_tok = sm_login.data['token']

        # Scrum Master can access Scrum Master dashboard -> 200
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm_tok}')
        sm_dash = self.client.get('/api/scrum-master/dashboard/')
        self.assertEqual(sm_dash.status_code, status.HTTP_200_OK)
        self.assertEqual(sm_dash.data['account']['user_id'], 'anjali_sm')
        self.assertEqual(sm_dash.data['metrics']['assigned_projects_count'], 0)

        # Scrum Master CANNOT access Admin Scrum Master APIs -> 403
        self.assertEqual(self.client.get('/api/admin/scrum-masters/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            self.client.post(
                '/api/admin/scrum-masters/create/',
                {'first_name': 'Other', 'user_id': 'other_sm', 'email': 'other@freematch.ai', 'password': 'Password123!'},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(f"/api/admin/scrum-masters/{sm_obj['id']}/toggle-status/").status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Non-Scrum-Master cannot access SM dashboard -> 403
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {admin_tok}')
        self.assertEqual(self.client.get('/api/scrum-master/dashboard/').status_code, status.HTTP_403_FORBIDDEN)

        # Admin suspends Scrum Master -> subsequent SM token & login rejected
        tog_res = self.client.post(f"/api/admin/scrum-masters/{sm_obj['id']}/toggle-status/")
        self.assertEqual(tog_res.status_code, status.HTTP_200_OK)
        self.assertEqual(tog_res.data['status'], 'Suspended')

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm_tok}')
        self.assertEqual(self.client.get('/api/scrum-master/dashboard/').status_code, status.HTTP_403_FORBIDDEN)

        self.client.credentials()
        self.assertEqual(self._login('anjali_sm', 'ScrumPass123!', 'scrum_master').status_code, status.HTTP_403_FORBIDDEN)

        # Admin reactivates Scrum Master -> login succeeds again
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {admin_tok}')
        tog_res2 = self.client.post(f"/api/admin/scrum-masters/{sm_obj['id']}/toggle-status/")
        self.assertEqual(tog_res2.status_code, status.HTTP_200_OK)
        self.assertEqual(tog_res2.data['status'], 'Active')

        self.client.credentials()
        self.assertEqual(self._login('anjali_sm', 'ScrumPass123!', 'scrum_master').status_code, status.HTTP_200_OK)


class ScrumMasterStage2Tests(APITestCase):
    def setUp(self):
        self.admin_user = User.objects.create_user(
            username='admin_stage2',
            email='admin2@freematch.ai',
            password='Password123!',
            first_name='Stage2',
            last_name='Admin',
            is_staff=True,
            is_superuser=True,
        )
        UserProfile.objects.create(user=self.admin_user, role='admin', verified=True)

        self.client_user = User.objects.create_user(
            username='client_stage2',
            email='client2@freematch.ai',
            password='ClientPass123!',
            first_name='Alice',
            last_name='Client',
        )
        UserProfile.objects.create(user=self.client_user, role='client')

        self.freelancer_user = User.objects.create_user(
            username='fl_stage2',
            email='fl2@freematch.ai',
            password='FreelancerPass123!',
            first_name='Bob',
            last_name='Freelancer',
        )
        UserProfile.objects.create(user=self.freelancer_user, role='freelancer')

        self.sm1 = User.objects.create_user(
            username='sm_one',
            email='sm1@freematch.ai',
            password='ScrumPass123!',
            first_name='Anjali',
            last_name='Nair',
        )
        UserProfile.objects.create(user=self.sm1, role='scrum_master', verified=True)

        self.sm2 = User.objects.create_user(
            username='sm_two',
            email='sm2@freematch.ai',
            password='ScrumPass123!',
            first_name='Vikram',
            last_name='Rao',
        )
        UserProfile.objects.create(user=self.sm2, role='scrum_master', verified=True)

        self.suspended_sm = User.objects.create_user(
            username='sm_suspended',
            email='smsusp@freematch.ai',
            password='ScrumPass123!',
            first_name='Suspended',
            last_name='Master',
            is_active=False,
        )
        UserProfile.objects.create(
            user=self.suspended_sm,
            role='scrum_master',
            is_deactivated=True,
            deactivation_period='Suspended by Admin',
        )

        self.category = SkillCategory.objects.create(name='Web Engineering')

        self.approved_proj_1 = Project.objects.create(
            client=self.client_user,
            category=self.category,
            title='SaaS Analytics Dashboard',
            description='Build an analytics dashboard with Django and React.',
            budget='$2500',
            duration='6 Weeks',
            approval_status='Approved',
            status='In Progress',
        )
        self.approved_proj_2 = Project.objects.create(
            client=self.client_user,
            category=self.category,
            title='E-Commerce API Revamp',
            description='Modernize checkout and catalog APIs.',
            budget='$3200',
            duration='2 Months',
            approval_status='Approved',
            status='Open',
        )
        self.unapproved_proj = Project.objects.create(
            client=self.client_user,
            category=self.category,
            title='Pending Audit Portal',
            description='Awaiting admin approval.',
            budget='$1200',
            duration='1 Month',
            approval_status='Pending Review',
            status='Open',
        )

    def _login(self, identifier, password, role):
        res = self.client.post(
            '/api/auth/login/',
            {'identifier': identifier, 'password': password, 'role': role},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        return res.data['token']

    def test_admin_assign_view_release_and_history_preservation(self):
        admin_tok = self._login('admin_stage2', 'Password123!', 'admin')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {admin_tok}')

        # 1. Assign sm1 to approved_proj_1
        assign_res = self.client.post(
            f'/api/admin/projects/{self.approved_proj_1.id}/assign-scrum-master/',
            {'scrum_master_id': self.sm1.id},
            format='json',
        )
        self.assertEqual(assign_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(assign_res.data['assignment']['project_title'], self.approved_proj_1.title)
        self.assertEqual(assign_res.data['assignment']['scrum_master_id'], self.sm1.id)
        self.assertEqual(assign_res.data['assignment']['assigned_by_id'], self.admin_user.id)
        self.assertEqual(assign_res.data['assignment']['status'], 'Active')
        self.assertTrue(assign_res.data['assignment']['is_active'])

        # 2. Admin can also assign sm1 to a second approved project (1 SM -> many projects)
        assign2_res = self.client.post(
            f'/api/admin/projects/{self.approved_proj_2.id}/assign-scrum-master/',
            {'scrum_master_id': self.sm1.id},
            format='json',
        )
        self.assertEqual(assign2_res.status_code, status.HTTP_201_CREATED)

        # Verify assigned_projects_count updates in admin scrum masters list
        sm_list = self.client.get('/api/admin/scrum-masters/')
        self.assertEqual(sm_list.status_code, status.HTTP_200_OK)
        sm1_row = next(item for item in sm_list.data['scrum_masters'] if item['id'] == self.sm1.id)
        self.assertEqual(sm1_row['assigned_projects_count'], 2)

        # Admin can view assignable projects with assignment status
        proj_list_res = self.client.get('/api/admin/scrum-assignment/projects/')
        self.assertEqual(proj_list_res.status_code, status.HTTP_200_OK)
        titles = [p['title'] for p in proj_list_res.data['projects']]
        self.assertIn(self.approved_proj_1.title, titles)
        self.assertIn(self.approved_proj_2.title, titles)
        self.assertNotIn(self.unapproved_proj.title, titles)
        self.assertEqual(proj_list_res.data['summary']['assigned'], 2)

        # 3. Release approved_proj_1 assignment
        release_res = self.client.post(
            f'/api/admin/projects/{self.approved_proj_1.id}/release-scrum-master/',
            {},
            format='json',
        )
        self.assertEqual(release_res.status_code, status.HTTP_200_OK)
        self.assertEqual(release_res.data['assignment']['status'], 'Released')
        self.assertIsNotNone(release_res.data['assignment']['released_at'])

        # 4. Released history remains in DB & can now assign sm2 to approved_proj_1
        re_assign = self.client.post(
            f'/api/admin/projects/{self.approved_proj_1.id}/assign-scrum-master/',
            {'scrum_master_id': self.sm2.id},
            format='json',
        )
        self.assertEqual(re_assign.status_code, status.HTTP_201_CREATED)

        hist_res = self.client.get('/api/admin/scrum-assignments/')
        self.assertEqual(hist_res.status_code, status.HTTP_200_OK)
        self.assertEqual(hist_res.data['summary']['total'], 3)
        self.assertEqual(hist_res.data['summary']['active'], 2)
        self.assertEqual(hist_res.data['summary']['released'], 1)
        self.assertEqual(
            ScrumAssignment.objects.filter(project=self.approved_proj_1).count(),
            2,
        )

    def test_release_with_nullable_assigned_by_and_history(self):
        ScrumAssignment.objects.create(
            project=self.approved_proj_1,
            scrum_master=self.sm1,
            assigned_by=None,
        )
        admin_tok = self._login('admin_stage2', 'Password123!', 'admin')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {admin_tok}')
        res = self.client.post(
            f'/api/admin/projects/{self.approved_proj_1.id}/release-scrum-master/',
            {},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['assignment']['status'], 'Released')
        self.assertEqual(ScrumAssignment.objects.filter(project=self.approved_proj_1, released_at__isnull=True).count(), 0)
        self.assertEqual(ScrumAssignment.objects.filter(project=self.approved_proj_1).count(), 1)

    def test_duplicate_active_assignment_rejected_api_and_db_constraint(self):
        admin_tok = self._login('admin_stage2', 'Password123!', 'admin')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {admin_tok}')

        res1 = self.client.post(
            f'/api/admin/projects/{self.approved_proj_1.id}/assign-scrum-master/',
            {'scrum_master_id': self.sm1.id},
            format='json',
        )
        self.assertEqual(res1.status_code, status.HTTP_201_CREATED)

        # Duplicate active assignment via API rejected with 409 Conflict
        res2 = self.client.post(
            f'/api/admin/projects/{self.approved_proj_1.id}/assign-scrum-master/',
            {'scrum_master_id': self.sm2.id},
            format='json',
        )
        self.assertEqual(res2.status_code, status.HTTP_409_CONFLICT)

        # DB partial UniqueConstraint also rejects duplicate active assignment directly
        with self.assertRaises(IntegrityError):
            ScrumAssignment.objects.create(
                project=self.approved_proj_1,
                scrum_master=self.sm2,
                assigned_by=self.admin_user,
            )

    def test_unapproved_project_and_suspended_scrum_master_rejected(self):
        admin_tok = self._login('admin_stage2', 'Password123!', 'admin')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {admin_tok}')

        # Unapproved project cannot be assigned
        unapproved_res = self.client.post(
            f'/api/admin/projects/{self.unapproved_proj.id}/assign-scrum-master/',
            {'scrum_master_id': self.sm1.id},
            format='json',
        )
        self.assertEqual(unapproved_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Suspended Scrum Master cannot be assigned
        suspended_res = self.client.post(
            f'/api/admin/projects/{self.approved_proj_1.id}/assign-scrum-master/',
            {'scrum_master_id': self.suspended_sm.id},
            format='json',
        )
        self.assertEqual(suspended_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Non-SM user cannot be assigned as Scrum Master
        client_as_sm = self.client.post(
            f'/api/admin/projects/{self.approved_proj_1.id}/assign-scrum-master/',
            {'scrum_master_id': self.client_user.id},
            format='json',
        )
        self.assertEqual(client_as_sm.status_code, status.HTTP_400_BAD_REQUEST)

        # Completed approved project cannot be assigned and is excluded from Available (unassigned) filter
        completed_proj = Project.objects.create(
            client=self.client_user,
            category=self.category,
            title='Completed Legacy Project',
            description='Already finished project.',
            budget='$1500',
            duration='2 Weeks',
            approval_status='Approved',
            status='Completed',
        )
        comp_assign = self.client.post(
            f'/api/admin/projects/{completed_proj.id}/assign-scrum-master/',
            {'scrum_master_id': self.sm1.id},
            format='json',
        )
        self.assertEqual(comp_assign.status_code, status.HTTP_400_BAD_REQUEST)

        all_res = self.client.get('/api/admin/scrum-assignment/projects/')
        self.assertEqual(all_res.status_code, status.HTTP_200_OK)
        comp_item = next((p for p in all_res.data['projects'] if p['id'] == completed_proj.id), None)
        self.assertIsNotNone(comp_item)
        self.assertEqual(comp_item['assignment_status'], 'Completed')
        self.assertFalse(comp_item['is_assignable'])

        avail_res = self.client.get('/api/admin/scrum-assignment/projects/?assignment_status=unassigned')
        self.assertEqual(avail_res.status_code, status.HTTP_200_OK)
        self.assertFalse(any(p['id'] == completed_proj.id for p in avail_res.data['projects']))

    def test_scrum_master_sees_only_assigned_projects_and_cannot_access_others(self):
        admin_tok = self._login('admin_stage2', 'Password123!', 'admin')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {admin_tok}')

        self.client.post(
            f'/api/admin/projects/{self.approved_proj_1.id}/assign-scrum-master/',
            {'scrum_master_id': self.sm1.id},
            format='json',
        )
        self.client.post(
            f'/api/admin/projects/{self.approved_proj_2.id}/assign-scrum-master/',
            {'scrum_master_id': self.sm2.id},
            format='json',
        )

        # Log in as sm1
        self.client.credentials()
        sm1_tok = self._login('sm_one', 'ScrumPass123!', 'scrum_master')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm1_tok}')

        # Dashboard shows only sm1's project
        dash = self.client.get('/api/scrum-master/dashboard/')
        self.assertEqual(dash.status_code, status.HTTP_200_OK)
        self.assertEqual(dash.data['metrics']['assigned_projects_count'], 1)
        self.assertEqual(len(dash.data['assigned_projects']), 1)
        self.assertEqual(dash.data['assigned_projects'][0]['id'], self.approved_proj_1.id)
        self.assertEqual(dash.data['assigned_projects'][0]['client']['name'], 'Alice Client')

        # Projects endpoint shows only sm1's project
        proj_list = self.client.get('/api/scrum-master/projects/')
        self.assertEqual(proj_list.status_code, status.HTTP_200_OK)
        self.assertEqual(proj_list.data['count'], 1)
        self.assertEqual(proj_list.data['projects'][0]['id'], self.approved_proj_1.id)

        # sm1 can view own assigned project detail
        own_detail = self.client.get(f'/api/scrum-master/projects/{self.approved_proj_1.id}/')
        self.assertEqual(own_detail.status_code, status.HTTP_200_OK)
        self.assertEqual(own_detail.data['project']['title'], self.approved_proj_1.title)

        # sm1 CANNOT access sm2's assigned project -> 403 Forbidden
        other_detail = self.client.get(f'/api/scrum-master/projects/{self.approved_proj_2.id}/')
        self.assertEqual(other_detail.status_code, status.HTTP_403_FORBIDDEN)

        # sm1 CANNOT access unapproved/unassigned project -> 403 Forbidden
        unassigned_detail = self.client.get(f'/api/scrum-master/projects/{self.unapproved_proj.id}/')
        self.assertEqual(unassigned_detail.status_code, status.HTTP_403_FORBIDDEN)

        # Once released by Admin, sm1 loses access immediately -> 403 Forbidden
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {admin_tok}')
        self.client.post(f'/api/admin/projects/{self.approved_proj_1.id}/release-scrum-master/')

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm1_tok}')
        released_detail = self.client.get(f'/api/scrum-master/projects/{self.approved_proj_1.id}/')
        self.assertEqual(released_detail.status_code, status.HTTP_403_FORBIDDEN)
        dash_after = self.client.get('/api/scrum-master/dashboard/')
        self.assertEqual(dash_after.data['metrics']['assigned_projects_count'], 0)

    def test_role_and_unauthenticated_access_restrictions(self):
        # Unauthenticated requests rejected across all Stage 2 endpoints
        self.client.credentials()
        for method, url in [
            ('get', '/api/admin/scrum-assignment/projects/'),
            ('post', f'/api/admin/projects/{self.approved_proj_1.id}/assign-scrum-master/'),
            ('post', f'/api/admin/projects/{self.approved_proj_1.id}/release-scrum-master/'),
            ('get', '/api/admin/scrum-assignments/'),
            ('get', '/api/scrum-master/projects/'),
            ('get', f'/api/scrum-master/projects/{self.approved_proj_1.id}/'),
        ]:
            resp = getattr(self.client, method)(url, {}, format='json')
            self.assertIn(resp.status_code, (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN))

        # Client, Freelancer, and Scrum Master cannot access Admin assignment APIs -> 403
        for username, password, role in [
            ('client_stage2', 'ClientPass123!', 'client'),
            ('fl_stage2', 'FreelancerPass123!', 'freelancer'),
            ('sm_one', 'ScrumPass123!', 'scrum_master'),
        ]:
            self.client.credentials()
            tok = self._login(username, password, role)
            self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {tok}')

            self.assertEqual(self.client.get('/api/admin/scrum-assignment/projects/').status_code, status.HTTP_403_FORBIDDEN)
            self.assertEqual(
                self.client.post(
                    f'/api/admin/projects/{self.approved_proj_1.id}/assign-scrum-master/',
                    {'scrum_master_id': self.sm1.id},
                    format='json',
                ).status_code,
                status.HTTP_403_FORBIDDEN,
            )
            self.assertEqual(
                self.client.post(
                    f'/api/admin/projects/{self.approved_proj_1.id}/release-scrum-master/',
                    {},
                    format='json',
                ).status_code,
                status.HTTP_403_FORBIDDEN,
            )
            self.assertEqual(self.client.get('/api/admin/scrum-assignments/').status_code, status.HTTP_403_FORBIDDEN)


class ScrumMasterStage3Tests(APITestCase):
    def setUp(self):
        self.admin_user = User.objects.create_user(
            username='admin_stage3',
            email='admin3@freematch.ai',
            password='Password123!',
            first_name='Stage3',
            last_name='Admin',
            is_staff=True,
            is_superuser=True,
        )
        UserProfile.objects.create(user=self.admin_user, role='admin', verified=True)

        self.client_user = User.objects.create_user(
            username='client_stage3',
            email='client3@freematch.ai',
            password='ClientPass123!',
            first_name='Claire',
            last_name='Client',
        )
        UserProfile.objects.create(user=self.client_user, role='client', company_name='Northstar Labs', verified=True)

        self.fl_hired = User.objects.create_user(
            username='fl_hired',
            email='fl_hired@freematch.ai',
            password='FreelancerPass123!',
            first_name='Haines',
            last_name='Dev',
        )
        UserProfile.objects.create(user=self.fl_hired, role='freelancer', verified=True)
        FreelancerProfile.objects.create(
            user=self.fl_hired,
            title='Full Stack Engineer',
            headline='Django & React Specialist',
            skills_list='React.js, Django, PostgreSQL',
            years_experience='4',
            rating=4.9,
            verified=True,
        )

        self.fl_unrelated = User.objects.create_user(
            username='fl_unrelated',
            email='fl_unrelated@freematch.ai',
            password='FreelancerPass123!',
            first_name='Maya',
            last_name='Other',
        )
        UserProfile.objects.create(user=self.fl_unrelated, role='freelancer', verified=True)

        self.sm1 = User.objects.create_user(
            username='sm_stage3_one',
            email='sm3_1@freematch.ai',
            password='ScrumPass123!',
            first_name='Priya',
            last_name='Nair',
        )
        UserProfile.objects.create(user=self.sm1, role='scrum_master', verified=True)

        self.sm2 = User.objects.create_user(
            username='sm_stage3_two',
            email='sm3_2@freematch.ai',
            password='ScrumPass123!',
            first_name='Rohan',
            last_name='Menon',
        )
        UserProfile.objects.create(user=self.sm2, role='scrum_master', verified=True)

        self.category = SkillCategory.objects.create(name='Web Development')

        self.proj_a = Project.objects.create(
            client=self.client_user,
            category=self.category,
            title='Project Alpha',
            description='Primary client portal',
            skills_required='React.js, Django, PostgreSQL',
            budget='₹10,000',
            duration='2 Weeks',
            approval_status='Approved',
            status='In Progress',
        )
        self.proj_b = Project.objects.create(
            client=self.client_user,
            category=self.category,
            title='Project Beta',
            description='Secondary mobile portal',
            skills_required='Python, React Native',
            budget='₹12,000',
            duration='1 Month',
            approval_status='Approved',
            status='In Progress',
        )

        self.contract_a = Contract.objects.create(
            contract_id='FMCT-A-001',
            project=self.proj_a,
            client=self.client_user,
            freelancer=self.fl_hired,
            freelancer_name='Haines Dev',
            project_name=self.proj_a.title,
            status='Active',
            agreed_amount='₹10,000',
        )
        self.contract_b = Contract.objects.create(
            contract_id='FMCT-B-001',
            project=self.proj_b,
            client=self.client_user,
            freelancer=self.fl_unrelated,
            freelancer_name='Maya Other',
            project_name=self.proj_b.title,
            status='Active',
            agreed_amount='₹12,000',
        )

        ContractMilestone.objects.create(
            contract=self.contract_a,
            milestone_number=1,
            title='API Foundation',
            amount='₹5,000',
            status='Paid',
        )
        ContractMilestone.objects.create(
            contract=self.contract_a,
            milestone_number=2,
            title='Frontend Delivery',
            amount='₹5,000',
            status='Pending',
        )
        SprintTask.objects.create(
            project=self.proj_a,
            assignee=self.fl_hired,
            title='Build Project APIs',
            status='Done',
        )
        SprintTask.objects.create(
            project=self.proj_b,
            assignee=self.fl_unrelated,
            title='Beta Secret Task',
            status='In Progress',
        )

        self.assign_a = ScrumAssignment.objects.create(
            project=self.proj_a,
            scrum_master=self.sm1,
            assigned_by=self.admin_user,
        )
        self.assign_b = ScrumAssignment.objects.create(
            project=self.proj_b,
            scrum_master=self.sm2,
            assigned_by=self.admin_user,
        )

        Notification.objects.create(
            user=self.sm1,
            notification_type='project',
            title='Alpha Update',
            message='Milestone 1 paid on Alpha',
            project_id=str(self.proj_a.id),
            project_name=self.proj_a.title,
        )
        Notification.objects.create(
            user=self.sm1,
            notification_type='project',
            title='Unassigned Alert',
            message='Old alert on Project Beta',
            project_id=str(self.proj_b.id),
            project_name=self.proj_b.title,
        )

    def _login(self, identifier, password, role):
        res = self.client.post(
            '/api/auth/login/',
            {'identifier': identifier, 'password': password, 'role': role},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        return res.data['token']

    def test_dashboard_overview_team_and_activities_real_data_isolation(self):
        sm1_tok = self._login('sm_stage3_one', 'ScrumPass123!', 'scrum_master')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm1_tok}')

        # Dashboard returns real counts, skills, team_count, and only Alpha activities/notifications
        dash = self.client.get('/api/scrum-master/dashboard/')
        self.assertEqual(dash.status_code, status.HTTP_200_OK)
        self.assertEqual(dash.data['metrics']['assigned_projects_count'], 1)
        self.assertEqual(dash.data['metrics']['total_team_members_count'], 2)
        self.assertEqual(dash.data['metrics']['active_contracts_count'], 1)
        self.assertEqual(dash.data['assigned_projects'][0]['skills'], ['React.js', 'Django', 'PostgreSQL'])
        self.assertEqual(dash.data['assigned_projects'][0]['progress'], 50)
        self.assertEqual(dash.data['assigned_projects'][0]['contract_status'], 'Active')
        notif_titles = [n['title'] for n in dash.data['notifications']]
        self.assertIn('Alpha Update', notif_titles)
        self.assertNotIn('Unassigned Alert', notif_titles)

        # Team endpoint for Project Alpha returns Client + fl_hired, NEVER fl_unrelated
        team_res = self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/team/')
        self.assertEqual(team_res.status_code, status.HTTP_200_OK)
        self.assertEqual(team_res.data['client']['user_id'], 'client_stage3')
        self.assertEqual(team_res.data['client']['company'], 'Northstar Labs')
        fl_usernames = [f['user_id'] for f in team_res.data['freelancers']]
        self.assertEqual(fl_usernames, ['fl_hired'])
        self.assertEqual(team_res.data['freelancers'][0]['contract_status'], 'Active')

        # Activities endpoint returns milestones, tasks, contracts, and notifications strictly for Project Alpha
        act_res = self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/activities/')
        self.assertEqual(act_res.status_code, status.HTTP_200_OK)
        act_titles = ' | '.join(a['title'] for a in act_res.data['activities'])
        self.assertIn('API Foundation', act_titles)
        self.assertIn('Build Project APIs', act_titles)
        self.assertNotIn('Beta Secret Task', act_titles)

        # sm1 CANNOT access Project Beta team, activities, or details -> 403 Forbidden
        self.assertEqual(self.client.get(f'/api/scrum-master/projects/{self.proj_b.id}/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get(f'/api/scrum-master/projects/{self.proj_b.id}/team/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get(f'/api/scrum-master/projects/{self.proj_b.id}/activities/').status_code, status.HTTP_403_FORBIDDEN)

    def test_project_communication_isolation_and_authorization(self):
        # Assign Project Beta ALSO to sm1 only for checking cross-project message isolation, or keep Beta on sm2:
        # First create an unrelated message on Project Beta between sm2 and client_user
        Message.objects.create(
            sender=self.sm2,
            receiver=self.client_user,
            project=self.proj_b,
            content='Secret Beta Message',
        )
        # Also create a generic Phase 1 Client<->Freelancer message on another context (project=None)
        Message.objects.create(
            sender=self.client_user,
            receiver=self.fl_hired,
            content='Phase 1 direct message',
        )

        sm1_tok = self._login('sm_stage3_one', 'ScrumPass123!', 'scrum_master')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm1_tok}')

        # Send message from sm1 to hired freelancer on Project Alpha
        send_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/messages/',
            {'receiver_id': self.fl_hired.id, 'content': 'Please share API status update.'},
            format='json',
        )
        self.assertEqual(send_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(send_res.data['data']['project_id'], self.proj_a.id)
        self.assertEqual(send_res.data['data']['sender'], 'sm_stage3_one')

        # Send message from sm1 to Client on Project Alpha
        send_client_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/messages/',
            {'receiver_id': self.client_user.id, 'content': 'Sprint tracking aligned with milestone 2.'},
            format='json',
        )
        self.assertEqual(send_client_res.status_code, status.HTTP_201_CREATED)

        # GET Project Alpha messages returns only Project Alpha SM messages (no Beta or Phase 1 unrelated msgs)
        get_res = self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/messages/')
        self.assertEqual(get_res.status_code, status.HTTP_200_OK)
        contents = [m['content'] for m in get_res.data['messages']]
        self.assertEqual(len(contents), 2)
        self.assertNotIn('Secret Beta Message', contents)
        self.assertNotIn('Phase 1 direct message', contents)

        # sm1 CANNOT message an unrelated freelancer on Project Alpha -> 403 Forbidden
        non_member_send = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/messages/',
            {'receiver_id': self.fl_unrelated.id, 'content': 'Unauthorized ping'},
            format='json',
        )
        self.assertEqual(non_member_send.status_code, status.HTTP_403_FORBIDDEN)

        # sm1 CANNOT view or send messages on Project Beta -> 403 Forbidden
        self.assertEqual(
            self.client.get(f'/api/scrum-master/projects/{self.proj_b.id}/messages/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(
                f'/api/scrum-master/projects/{self.proj_b.id}/messages/',
                {'receiver_id': self.client_user.id, 'content': 'Unauthorized project chat'},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # sm1 CANNOT spoof another user on legacy /api/messages/send/ -> 403 Forbidden
        spoof_res = self.client.post(
            '/api/messages/send/',
            {'sender': 'client_stage3', 'receiver': 'fl_unrelated', 'content': 'Spoofed'},
            format='json',
        )
        self.assertEqual(spoof_res.status_code, status.HTTP_403_FORBIDDEN)

        # Admin releases sm1 from Project Alpha -> sm1 immediately loses all access -> 403 Forbidden
        admin_tok = self._login('admin_stage3', 'Password123!', 'admin')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {admin_tok}')
        self.assertEqual(
            self.client.post(f'/api/admin/projects/{self.proj_a.id}/release-scrum-master/').status_code,
            status.HTTP_200_OK,
        )

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm1_tok}')
        self.assertEqual(self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/team/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/activities/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/messages/').status_code, status.HTTP_403_FORBIDDEN)

    def test_client_freelancer_communication_regression_and_role_guards(self):
        # Client <-> Freelancer legacy messaging flow continues working
        self.client.credentials()
        cf_send = self.client.post(
            '/api/messages/send/',
            {'sender': 'client_stage3', 'receiver': 'fl_hired', 'content': 'Client checking milestone 2'},
            format='json',
        )
        self.assertEqual(cf_send.status_code, status.HTTP_201_CREATED)

        cf_get = self.client.get('/api/messages/?user_id=fl_hired&other_user=client_stage3')
        self.assertEqual(cf_get.status_code, status.HTTP_200_OK)
        self.assertTrue(any(m['text'] == 'Client checking milestone 2' for m in cf_get.data['messages']))

        mark_res = self.client.post(
            '/api/messages/mark-read/',
            {'user_id': 'fl_hired', 'sender': 'client_stage3'},
            format='json',
        )
        self.assertEqual(mark_res.status_code, status.HTTP_200_OK)

        # Client replying to assigned Scrum Master links cleanly to Project Alpha
        sm_reply = self.client.post(
            '/api/messages/send/',
            {'sender': 'client_stage3', 'receiver': 'sm_stage3_one', 'content': 'Reply from client to SM'},
            format='json',
        )
        self.assertEqual(sm_reply.status_code, status.HTTP_201_CREATED)

        sm1_tok = self._login('sm_stage3_one', 'ScrumPass123!', 'scrum_master')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm1_tok}')
        sm_msgs = self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/messages/')
        self.assertEqual(sm_msgs.status_code, status.HTTP_200_OK)
        self.assertTrue(any(m['content'] == 'Reply from client to SM' for m in sm_msgs.data['messages']))

        # Client, Freelancer, and Admin cannot access Scrum Master Stage 3 endpoints -> 403
        for uname, pw, rname in [
            ('client_stage3', 'ClientPass123!', 'client'),
            ('fl_hired', 'FreelancerPass123!', 'freelancer'),
            ('admin_stage3', 'Password123!', 'admin'),
        ]:
            self.client.credentials()
            tok = self._login(uname, pw, rname)
            self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {tok}')
            self.assertEqual(self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/team/').status_code, status.HTTP_403_FORBIDDEN)
            self.assertEqual(self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/activities/').status_code, status.HTTP_403_FORBIDDEN)
            self.assertEqual(self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/messages/').status_code, status.HTTP_403_FORBIDDEN)


class ScrumMasterStage4Tests(APITestCase):
    def setUp(self):
        self.admin_user = User.objects.create_user(
            username='admin_stage4',
            email='admin4@freematch.ai',
            password='Password123!',
            first_name='Stage4',
            last_name='Admin',
            is_staff=True,
            is_superuser=True,
        )
        UserProfile.objects.create(user=self.admin_user, role='admin', verified=True)

        self.client_user = User.objects.create_user(
            username='client_stage4',
            email='client4@freematch.ai',
            password='ClientPass123!',
            first_name='Clara',
            last_name='Client',
        )
        UserProfile.objects.create(user=self.client_user, role='client', verified=True)

        self.fl_hired = User.objects.create_user(
            username='fl_stage4_hired',
            email='fl4hired@freematch.ai',
            password='FreelancerPass123!',
            first_name='Dev',
            last_name='Hired',
        )
        UserProfile.objects.create(user=self.fl_hired, role='freelancer', verified=True)
        FreelancerProfile.objects.create(user=self.fl_hired, title='Backend Engineer')

        self.fl_other = User.objects.create_user(
            username='fl_stage4_other',
            email='fl4other@freematch.ai',
            password='FreelancerPass123!',
            first_name='Other',
            last_name='Dev',
        )
        UserProfile.objects.create(user=self.fl_other, role='freelancer', verified=True)

        self.sm1 = User.objects.create_user(
            username='sm_stage4_one',
            email='sm4_1@freematch.ai',
            password='ScrumPass123!',
            first_name='Arjun',
            last_name='SM',
        )
        UserProfile.objects.create(user=self.sm1, role='scrum_master', verified=True)

        self.sm2 = User.objects.create_user(
            username='sm_stage4_two',
            email='sm4_2@freematch.ai',
            password='ScrumPass123!',
            first_name='Neha',
            last_name='SM',
        )
        UserProfile.objects.create(user=self.sm2, role='scrum_master', verified=True)

        self.category = SkillCategory.objects.create(name='Full Stack Web')

        self.proj_a = Project.objects.create(
            client=self.client_user,
            category=self.category,
            title='Stage4 Portal',
            description='Sprint & Task tested portal',
            budget='₹15,000',
            duration='1 Month',
            approval_status='Approved',
            status='In Progress',
        )
        self.proj_b = Project.objects.create(
            client=self.client_user,
            category=self.category,
            title='Unassigned Stage4 Portal',
            description='Managed by sm2 only',
            budget='₹8,000',
            duration='2 Weeks',
            approval_status='Approved',
            status='In Progress',
        )

        self.contract_a = Contract.objects.create(
            contract_id='FMCT-S4-A',
            project=self.proj_a,
            client=self.client_user,
            freelancer=self.fl_hired,
            freelancer_name='Dev Hired',
            project_name=self.proj_a.title,
            status='Active',
            agreed_amount='₹15,000',
        )
        self.contract_b = Contract.objects.create(
            contract_id='FMCT-S4-B',
            project=self.proj_b,
            client=self.client_user,
            freelancer=self.fl_other,
            freelancer_name='Other Dev',
            project_name=self.proj_b.title,
            status='Active',
            agreed_amount='₹8,000',
        )

        # Phase 1 milestone + SprintTask (must never be corrupted or paid by Scrum tasks)
        self.milestone_1 = ContractMilestone.objects.create(
            contract=self.contract_a,
            milestone_number=1,
            title='Milestone Phase 1',
            amount='₹15,000',
            status='Pending',
        )
        self.phase1_task = SprintTask.objects.create(
            project=self.proj_a,
            milestone=self.milestone_1,
            milestone_number=1,
            title='Milestone Phase 1',
            budget='₹15,000',
            assignee=self.fl_hired,
            status='To Do',
        )

        self.assign_a = ScrumAssignment.objects.create(
            project=self.proj_a,
            scrum_master=self.sm1,
            assigned_by=self.admin_user,
        )
        self.assign_b = ScrumAssignment.objects.create(
            project=self.proj_b,
            scrum_master=self.sm2,
            assigned_by=self.admin_user,
        )

    def _login(self, identifier, password, role):
        res = self.client.post(
            '/api/auth/login/',
            {'identifier': identifier, 'password': password, 'role': role},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        return res.data['token']

    def test_sprint_creation_validation_editing_and_isolation(self):
        sm1_tok = self._login('sm_stage4_one', 'ScrumPass123!', 'scrum_master')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm1_tok}')

        today = timezone.localdate()
        s1_start = today.isoformat()
        s1_end = (today + timedelta(days=13)).isoformat()

        # Create valid Planned sprint
        create_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/sprints/',
            {
                'name': 'Sprint 1',
                'objective': 'Deliver authentication & dashboard APIs',
                'start_date': s1_start,
                'end_date': s1_end,
                'status': 'Active',
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        sprint_id = create_res.data['sprint']['id']
        self.assertEqual(create_res.data['sprint']['status'], 'Active')

        # Reject end_date <= start_date
        bad_date_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/sprints/',
            {
                'name': 'Invalid Dates Sprint',
                'start_date': s1_end,
                'end_date': s1_start,
                'status': 'Planned',
            },
            format='json',
        )
        self.assertEqual(bad_date_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Reject overlapping Planned sprint on same project
        overlap_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/sprints/',
            {
                'name': 'Overlapping Sprint',
                'start_date': (today + timedelta(days=5)).isoformat(),
                'end_date': (today + timedelta(days=18)).isoformat(),
                'status': 'Planned',
            },
            format='json',
        )
        self.assertEqual(overlap_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Non-overlapping future Planned sprint succeeds
        s2_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/sprints/',
            {
                'name': 'Sprint 2',
                'objective': 'Reporting prep',
                'start_date': (today + timedelta(days=14)).isoformat(),
                'end_date': (today + timedelta(days=27)).isoformat(),
                'status': 'Planned',
            },
            format='json',
        )
        self.assertEqual(s2_res.status_code, status.HTTP_201_CREATED)

        # Edit Sprint 1 details & status -> Completed (preserves record)
        edit_res = self.client.patch(
            f'/api/scrum-master/projects/{self.proj_a.id}/sprints/{sprint_id}/',
            {'objective': 'Completed core APIs', 'status': 'Completed'},
            format='json',
        )
        self.assertEqual(edit_res.status_code, status.HTTP_200_OK)
        self.assertEqual(edit_res.data['sprint']['status'], 'Completed')

        # Overview lists both Active/Planned/Completed accurately
        list_res = self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/sprints/')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(list_res.data['sprint_overview']['total'], 2)
        self.assertEqual(list_res.data['sprint_overview']['completed'], 1)
        self.assertEqual(list_res.data['sprint_overview']['planned'], 1)

        # Unassigned SM CANNOT access or create sprints on proj_b -> 403 Forbidden
        self.assertEqual(
            self.client.get(f'/api/scrum-master/projects/{self.proj_b.id}/sprints/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(
                f'/api/scrum-master/projects/{self.proj_b.id}/sprints/',
                {'name': 'Hijack Sprint', 'start_date': s1_start, 'end_date': s1_end},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_task_lifecycle_assignment_blockers_overdue_and_phase1_payment_isolation(self):
        sm1_tok = self._login('sm_stage4_one', 'ScrumPass123!', 'scrum_master')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm1_tok}')

        today = timezone.localdate()
        sprint = Sprint.objects.create(
            project=self.proj_a,
            created_by=self.sm1,
            name='Execution Sprint',
            start_date=today - timedelta(days=5),
            end_date=today + timedelta(days=9),
            status='Active',
        )

        # Reject assigning an uncontracted freelancer (fl_other belongs to proj_b, not proj_a)
        bad_fl_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/tasks/',
            {
                'sprint_id': sprint.id,
                'title': 'Unauthorized assignee task',
                'assigned_freelancer_id': self.fl_other.id,
                'priority': 'High',
            },
            format='json',
        )
        self.assertEqual(bad_fl_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Reject due_date < start_date and invalid priority
        bad_due_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/tasks/',
            {
                'sprint_id': sprint.id,
                'title': 'Bad Dates',
                'start_date': today.isoformat(),
                'due_date': (today - timedelta(days=2)).isoformat(),
            },
            format='json',
        )
        self.assertEqual(bad_due_res.status_code, status.HTTP_400_BAD_REQUEST)

        bad_pri_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/tasks/',
            {'sprint_id': sprint.id, 'title': 'Bad Priority', 'priority': 'Urgent'},
            format='json',
        )
        self.assertEqual(bad_pri_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Create overdue task assigned to contracted fl_hired
        past_due = (today - timedelta(days=1)).isoformat()
        t1_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/tasks/',
            {
                'sprint_id': sprint.id,
                'title': 'Implement Sprint APIs',
                'description': 'Build REST endpoints',
                'assigned_freelancer_id': self.fl_hired.id,
                'priority': 'Critical',
                'status': 'In Progress',
                'start_date': (today - timedelta(days=4)).isoformat(),
                'due_date': past_due,
            },
            format='json',
        )
        self.assertEqual(t1_res.status_code, status.HTTP_201_CREATED)
        t1_id = t1_res.data['task']['id']
        self.assertTrue(t1_res.data['task']['is_overdue'])

        # Overdue alert notification generated for SM
        self.assertTrue(
            Notification.objects.filter(
                user=self.sm1,
                title__startswith='Overdue Task: Implement Sprint APIs',
            ).exists()
        )

        # Create second task and mark Blocked with blocker_description
        t2_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/tasks/',
            {
                'sprint_id': sprint.id,
                'title': 'Integrate Auth Middleware',
                'assigned_freelancer_id': self.fl_hired.id,
                'priority': 'High',
                'status': 'Blocked',
                'blocker_description': 'Waiting for test env secret',
                'due_date': (today + timedelta(days=3)).isoformat(),
            },
            format='json',
        )
        self.assertEqual(t2_res.status_code, status.HTTP_201_CREATED)

        # Board, search, filters, and overview counts reflect real DB state
        board_res = self.client.get(
            f'/api/scrum-master/projects/{self.proj_a.id}/tasks/?priority=Critical&search=Sprint'
        )
        self.assertEqual(board_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(board_res.data['tasks']), 1)
        self.assertEqual(board_res.data['task_overview']['total'], 2)
        self.assertEqual(board_res.data['task_overview']['in_progress'], 1)
        self.assertEqual(board_res.data['task_overview']['blocked'], 1)
        self.assertEqual(board_res.data['task_overview']['overdue'], 1)

        # Mark t1 Done -> Sprint completion updates to 50%, Phase 1 milestone & Payment remain UNTOUCHED!
        done_res = self.client.patch(
            f'/api/scrum-master/projects/{self.proj_a.id}/tasks/{t1_id}/',
            {'status': 'Done'},
            format='json',
        )
        self.assertEqual(done_res.status_code, status.HTTP_200_OK)
        self.assertEqual(done_res.data['task']['status'], 'Done')
        self.assertFalse(done_res.data['task']['is_overdue'])

        sprint_check = self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/sprints/{sprint.id}/')
        self.assertEqual(sprint_check.data['sprint']['completion_percentage'], 50)

        # Verify Phase 1 compatibility: Phase 1 milestone, contract, SprintTask, and Payment were NOT modified
        self.milestone_1.refresh_from_db()
        self.phase1_task.refresh_from_db()
        self.contract_a.refresh_from_db()
        self.assertEqual(self.milestone_1.status, 'Pending')
        self.assertEqual(self.phase1_task.status, 'To Do')
        self.assertEqual(self.contract_a.status, 'Active')
        self.assertEqual(Payment.objects.filter(contract=self.contract_a).count(), 0)

        # Releasing SM immediately blocks task & sprint management -> 403 Forbidden
        admin_tok = self._login('admin_stage4', 'Password123!', 'admin')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {admin_tok}')
        self.assertEqual(
            self.client.post(f'/api/admin/projects/{self.proj_a.id}/release-scrum-master/').status_code,
            status.HTTP_200_OK,
        )
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm1_tok}')
        self.assertEqual(
            self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/tasks/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_freelancer_task_access_and_phase1_regression(self):
        today = timezone.localdate()
        sp_a = Sprint.objects.create(
            project=self.proj_a,
            created_by=self.sm1,
            name='FL Access Sprint',
            start_date=today,
            end_date=today + timedelta(days=7),
            status='Active',
        )
        sp_b = Sprint.objects.create(
            project=self.proj_b,
            created_by=self.sm2,
            name='Unrelated Sprint',
            start_date=today,
            end_date=today + timedelta(days=7),
            status='Active',
        )
        task_mine = ScrumTask.objects.create(
            project=self.proj_a,
            sprint=sp_a,
            assigned_freelancer=self.fl_hired,
            created_by=self.sm1,
            title='My Assigned Scrum Task',
            description='Work on profile form',
            priority='High',
            status='To Do',
            due_date=today + timedelta(days=3),
        )
        task_other = ScrumTask.objects.create(
            project=self.proj_b,
            sprint=sp_b,
            assigned_freelancer=self.fl_other,
            created_by=self.sm2,
            title='Other Freelancer Task',
            status='To Do',
        )

        # Log in as fl_hired
        fl_tok = self._login('fl_stage4_hired', 'FreelancerPass123!', 'freelancer')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {fl_tok}')

        # Freelancer sees ONLY own assigned task
        fl_list = self.client.get('/api/freelancer/scrum-tasks/')
        self.assertEqual(fl_list.status_code, status.HTTP_200_OK)
        self.assertEqual([t['id'] for t in fl_list.data['tasks']], [task_mine.id])

        # Freelancer CANNOT view or modify another freelancer's task -> 403 Forbidden
        self.assertEqual(self.client.get(f'/api/freelancer/scrum-tasks/{task_other.id}/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            self.client.patch(
                f'/api/freelancer/scrum-tasks/{task_other.id}/',
                {'status': 'Done'},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Freelancer CANNOT modify sprint dates/objectives, reassign tasks, or call SM sprint APIs -> 403 Forbidden
        self.assertEqual(
            self.client.patch(
                f'/api/freelancer/scrum-tasks/{task_mine.id}/',
                {'assigned_freelancer_id': self.fl_other.id},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.patch(
                f'/api/freelancer/scrum-tasks/{task_mine.id}/',
                {'due_date': (today + timedelta(days=30)).isoformat()},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/sprints/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Freelancer CAN update permitted status + blocker + add progress comment (notifies SM)
        upd_res = self.client.patch(
            f'/api/freelancer/scrum-tasks/{task_mine.id}/',
            {
                'status': 'Blocked',
                'blocker_description': 'Need API schema confirmation',
                'comment': 'Paused pending schema clarification',
            },
            format='json',
        )
        self.assertEqual(upd_res.status_code, status.HTTP_200_OK)
        self.assertEqual(upd_res.data['task']['status'], 'Blocked')
        self.assertEqual(len(upd_res.data['task']['updates']), 1)
        self.assertTrue(
            Notification.objects.filter(
                user=self.sm1,
                title__startswith="Blocker Reported on 'My Assigned Scrum Task'",
            ).exists()
        )

        # Phase 1 milestone SprintTask API still works identically for Freelancer & Client
        p1_list = self.client.get('/api/sprint-tasks/?freelancer=fl_stage4_hired')
        self.assertEqual(p1_list.status_code, status.HTTP_200_OK)
        self.assertTrue(any(item['id'] == self.phase1_task.id for item in p1_list.data))

        p1_put = self.client.put(
            f'/api/sprint-tasks/{self.phase1_task.id}/',
            {'status': 'In Progress', 'user_id': 'fl_stage4_hired'},
            format='json',
        )
        self.assertEqual(p1_put.status_code, status.HTTP_200_OK)
        self.milestone_1.refresh_from_db()
        self.assertEqual(self.milestone_1.status, 'In Progress')

    def test_client_read_only_scrum_progress_isolation_and_permissions(self):
        today = timezone.localdate()
        sm_tok = self._login('sm_stage4_one', 'ScrumPass123!', 'scrum_master')
        fl_tok = self._login('fl_stage4_hired', 'FreelancerPass123!', 'freelancer')
        cl_tok = self._login('client_stage4', 'ClientPass123!', 'client')

        # Second isolated client + project + sprint + task
        other_client = User.objects.create_user(
            username='client_stage4_isolated',
            email='client4isolated@freematch.ai',
            password='ClientPass123!',
            first_name='Other',
            last_name='Client',
        )
        UserProfile.objects.create(user=other_client, role='client', verified=True)
        other_cl_tok = self._login('client_stage4_isolated', 'ClientPass123!', 'client')

        other_proj = Project.objects.create(
            client=other_client,
            category=self.category,
            title='Confidential Other Client Project',
            description='Must remain invisible to client_stage4',
            budget='₹20,000',
            duration='1 Month',
            approval_status='Approved',
            status='In Progress',
        )
        other_sprint = Sprint.objects.create(
            project=other_proj,
            created_by=self.sm2,
            name='Other Client Sprint',
            start_date=today,
            end_date=today + timedelta(days=7),
            status='Active',
        )
        other_task = ScrumTask.objects.create(
            project=other_proj,
            sprint=other_sprint,
            assigned_freelancer=self.fl_other,
            created_by=self.sm2,
            title='Secret Other Client Task',
            status='In Progress',
        )

        # Scrum Master creates sprint and 2 tasks on proj_a (1 Done, 1 Blocked)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm_tok}')
        sp_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/sprints/',
            {
                'name': 'Client Visibility Sprint 1',
                'objective': 'Build core backend APIs',
                'start_date': today.isoformat(),
                'end_date': (today + timedelta(days=10)).isoformat(),
                'status': 'Active',
            },
            format='json',
        )
        self.assertEqual(sp_res.status_code, status.HTTP_201_CREATED)
        sp_id = sp_res.data['sprint']['id']

        t1_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/tasks/',
            {
                'sprint_id': sp_id,
                'title': 'Auth Endpoints Setup',
                'description': 'Implement token auth endpoints',
                'assigned_freelancer_id': self.fl_hired.id,
                'priority': 'High',
                'status': 'Done',
                'due_date': (today + timedelta(days=3)).isoformat(),
            },
            format='json',
        )
        self.assertEqual(t1_res.status_code, status.HTTP_201_CREATED)

        t2_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/tasks/',
            {
                'sprint_id': sp_id,
                'title': 'Webhook Sync',
                'description': 'Integrate webhook listener',
                'assigned_freelancer_id': self.fl_hired.id,
                'priority': 'Critical',
                'status': 'To Do',
                'due_date': (today + timedelta(days=5)).isoformat(),
            },
            format='json',
        )
        self.assertEqual(t2_res.status_code, status.HTTP_201_CREATED)
        t2_id = t2_res.data['task']['id']

        # Freelancer updates task status, sets blocker, and posts comment
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {fl_tok}')
        fl_upd = self.client.patch(
            f'/api/freelancer/scrum-tasks/{t2_id}/',
            {
                'status': 'Blocked',
                'blocker_description': 'Waiting on sandbox webhook secret',
                'comment': 'API handler ready, paused pending secret config',
            },
            format='json',
        )
        self.assertEqual(fl_upd.status_code, status.HTTP_200_OK)

        # Unauthenticated, Freelancer, and Scrum Master cannot access Client APIs
        self.client.credentials()
        self.assertIn(
            self.client.get('/api/client/scrum-progress/').status_code,
            (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
        )
        for non_cl_tok in (fl_tok, sm_tok):
            self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {non_cl_tok}')
            self.assertEqual(self.client.get('/api/client/scrum-progress/').status_code, status.HTTP_403_FORBIDDEN)
            self.assertEqual(self.client.get(f'/api/client/scrum-tasks/{t2_id}/').status_code, status.HTTP_403_FORBIDDEN)

        # Authenticated Client sees only own sprints, tasks, progress (1/2 = 50%), blocker & comments
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {cl_tok}')
        prog_res = self.client.get('/api/client/scrum-progress/')
        self.assertEqual(prog_res.status_code, status.HTTP_200_OK)
        self.assertEqual(prog_res.data['overview']['total'], 2)
        self.assertEqual(prog_res.data['overview']['done'], 1)
        self.assertEqual(prog_res.data['overview']['pending'], 1)
        self.assertEqual(prog_res.data['overview']['blocked'], 1)
        self.assertEqual(prog_res.data['overview']['completion_percentage'], 50)

        sprint_names = [s['name'] for s in prog_res.data['sprints']]
        self.assertIn('Client Visibility Sprint 1', sprint_names)
        self.assertNotIn('Other Client Sprint', sprint_names)

        task_titles = [t['title'] for t in prog_res.data['tasks']]
        self.assertEqual(set(task_titles), {'Auth Endpoints Setup', 'Webhook Sync'})
        self.assertNotIn('Secret Other Client Task', task_titles)

        # Raw freelancer email omitted from client payload
        for t in prog_res.data['tasks']:
            if t.get('assigned_freelancer'):
                self.assertNotIn('email', t['assigned_freelancer'])

        # Client views task details + freelancer comment + blocker description
        detail_res = self.client.get(f'/api/client/scrum-tasks/{t2_id}/')
        self.assertEqual(detail_res.status_code, status.HTTP_200_OK)
        self.assertEqual(detail_res.data['task']['status'], 'Blocked')
        self.assertEqual(detail_res.data['task']['blocker_description'], 'Waiting on sandbox webhook secret')
        self.assertEqual(len(detail_res.data['task']['updates']), 1)
        self.assertEqual(detail_res.data['task']['updates'][0]['comment'], 'API handler ready, paused pending secret config')

        # Cross-client isolation enforced on project filter & task detail
        self.assertEqual(
            self.client.get(f'/api/client/scrum-progress/?project_id={other_proj.id}').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get(f'/api/client/scrum-tasks/{other_task.id}/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {other_cl_tok}')
        self.assertEqual(
            self.client.get(f'/api/client/scrum-tasks/{t2_id}/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Client cannot mutate sprints, tasks, or comments via Client, SM, or Freelancer endpoints
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {cl_tok}')
        self.assertEqual(
            self.client.post('/api/client/scrum-progress/', {'title': 'Hack'}, format='json').status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )
        self.assertEqual(
            self.client.patch(f'/api/client/scrum-tasks/{t2_id}/', {'status': 'Done'}, format='json').status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )
        self.assertEqual(
            self.client.delete(f'/api/client/scrum-tasks/{t2_id}/').status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )
        self.assertEqual(
            self.client.post(f'/api/scrum-master/projects/{self.proj_a.id}/sprints/', {'name': 'X'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.patch(f'/api/freelancer/scrum-tasks/{t2_id}/', {'status': 'Done'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Phase 1 contract milestone remains untouched (no auto-payment or auto-approval from Done ScrumTask)
        self.milestone_1.refresh_from_db()
        self.assertEqual(self.milestone_1.status, 'Pending')


class ScrumMasterStage5Tests(APITestCase):
    def setUp(self):
        self.admin_user = User.objects.create_user(
            username='admin_stage5',
            email='admin5@freematch.ai',
            password='Password123!',
            first_name='Stage5',
            last_name='Admin',
            is_staff=True,
            is_superuser=True,
        )
        UserProfile.objects.create(user=self.admin_user, role='admin', verified=True)

        self.client_a = User.objects.create_user(
            username='client_s5_a',
            email='client5a@freematch.ai',
            password='ClientPass123!',
            first_name='ClientA',
            last_name='Owner',
        )
        UserProfile.objects.create(user=self.client_a, role='client', verified=True)

        self.client_b = User.objects.create_user(
            username='client_s5_b',
            email='client5b@freematch.ai',
            password='ClientPass123!',
            first_name='ClientB',
            last_name='Other',
        )
        UserProfile.objects.create(user=self.client_b, role='client', verified=True)

        self.fl_a = User.objects.create_user(
            username='fl_s5_a',
            email='fl5a@freematch.ai',
            password='FreelancerPass123!',
            first_name='FreelancerA',
            last_name='Hired',
        )
        UserProfile.objects.create(user=self.fl_a, role='freelancer', verified=True)

        self.fl_b = User.objects.create_user(
            username='fl_s5_b',
            email='fl5b@freematch.ai',
            password='FreelancerPass123!',
            first_name='FreelancerB',
            last_name='External',
        )
        UserProfile.objects.create(user=self.fl_b, role='freelancer', verified=True)

        self.sm_a = User.objects.create_user(
            username='sm_s5_a',
            email='sm5a@freematch.ai',
            password='ScrumPass123!',
            first_name='Meera',
            last_name='Scrum',
        )
        UserProfile.objects.create(user=self.sm_a, role='scrum_master', verified=True)

        self.sm_b = User.objects.create_user(
            username='sm_s5_b',
            email='sm5b@freematch.ai',
            password='ScrumPass123!',
            first_name='Kiran',
            last_name='Scrum',
        )
        UserProfile.objects.create(user=self.sm_b, role='scrum_master', verified=True)

        self.category = SkillCategory.objects.create(name='Agile Delivery')

        self.proj_a = Project.objects.create(
            client=self.client_a,
            category=self.category,
            title='Stage5 Core App',
            description='Video conferencing project',
            budget='₹20,000',
            duration='1 Month',
            approval_status='Approved',
            status='In Progress',
        )
        self.proj_b = Project.objects.create(
            client=self.client_b,
            category=self.category,
            title='Stage5 External App',
            description='Unrelated client project',
            budget='₹10,000',
            duration='2 Weeks',
            approval_status='Approved',
            status='In Progress',
        )

        self.contract_a = Contract.objects.create(
            contract_id='FMCT-S5-A',
            project=self.proj_a,
            client=self.client_a,
            freelancer=self.fl_a,
            freelancer_name='FreelancerA Hired',
            project_name=self.proj_a.title,
            status='Active',
            agreed_amount='₹20,000',
        )
        self.contract_b = Contract.objects.create(
            contract_id='FMCT-S5-B',
            project=self.proj_b,
            client=self.client_b,
            freelancer=self.fl_b,
            freelancer_name='FreelancerB External',
            project_name=self.proj_b.title,
            status='Active',
            agreed_amount='₹10,000',
        )

        ScrumAssignment.objects.create(project=self.proj_a, scrum_master=self.sm_a, assigned_by=self.admin_user)
        ScrumAssignment.objects.create(project=self.proj_b, scrum_master=self.sm_b, assigned_by=self.admin_user)

        today = timezone.localdate()
        self.sprint_a = Sprint.objects.create(
            project=self.proj_a,
            created_by=self.sm_a,
            name='Stage5 Sprint 1',
            start_date=today,
            end_date=today + timedelta(days=10),
            status='Active',
        )
        self.task_a = ScrumTask.objects.create(
            project=self.proj_a,
            sprint=self.sprint_a,
            assigned_freelancer=self.fl_a,
            created_by=self.sm_a,
            title='Prepare Demo Build',
            status='In Progress',
        )

    def _login(self, identifier, password, role):
        res = self.client.post(
            '/api/auth/login/',
            {'identifier': identifier, 'password': password, 'role': role},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        return res.data['token']

    def test_meeting_scheduling_validation_duplicates_conflicts_and_notifications(self):
        sm_tok = self._login('sm_s5_a', 'ScrumPass123!', 'scrum_master')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm_tok}')

        today = timezone.localdate()
        future_day = (today + timedelta(days=2)).isoformat()
        past_day = (today - timedelta(days=2)).isoformat()

        # Reject past date
        self.assertEqual(
            self.client.post(
                f'/api/scrum-master/projects/{self.proj_a.id}/meetings/',
                {
                    'title': 'Past Sync',
                    'meeting_type': 'Daily Scrum',
                    'meeting_date': past_day,
                    'start_time': '10:00',
                    'end_time': '10:30',
                },
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Reject past start_time when meeting_date is today
        now_local = timezone.localtime()
        if now_local.hour > 0 or now_local.minute >= 5:
            past_time_str = (now_local - timedelta(minutes=5)).strftime('%H:%M')
            end_time_str = (now_local + timedelta(minutes=25)).strftime('%H:%M')
            if end_time_str > past_time_str:
                self.assertEqual(
                    self.client.post(
                        f'/api/scrum-master/projects/{self.proj_a.id}/meetings/',
                        {
                            'title': 'Past Time Today',
                            'meeting_type': 'Daily Scrum',
                            'meeting_date': today.isoformat(),
                            'start_time': past_time_str,
                            'end_time': end_time_str,
                        },
                        format='json',
                    ).status_code,
                    status.HTTP_400_BAD_REQUEST,
                )

        # Reject end_time <= start_time
        self.assertEqual(
            self.client.post(
                f'/api/scrum-master/projects/{self.proj_a.id}/meetings/',
                {
                    'title': 'Reversed Time',
                    'meeting_type': 'Daily Scrum',
                    'meeting_date': future_day,
                    'start_time': '14:00',
                    'end_time': '13:30',
                },
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Reject inviting an external/uncontracted user (fl_b belongs to proj_b)
        self.assertEqual(
            self.client.post(
                f'/api/scrum-master/projects/{self.proj_a.id}/meetings/',
                {
                    'title': 'Invalid Invitees',
                    'meeting_type': 'Daily Scrum',
                    'meeting_date': future_day,
                    'start_time': '10:00',
                    'end_time': '10:30',
                    'invited_participant_ids': [self.fl_b.id],
                },
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Reject SM scheduling on unassigned project proj_b -> 403
        self.assertEqual(
            self.client.post(
                f'/api/scrum-master/projects/{self.proj_b.id}/meetings/',
                {
                    'title': 'Unauthorized Project Meeting',
                    'meeting_type': 'Daily Scrum',
                    'meeting_date': future_day,
                    'start_time': '10:00',
                    'end_time': '10:30',
                },
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Valid meeting creation invites client_a & fl_a and sends notifications
        create_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/meetings/',
            {
                'title': 'Sprint 1 Planning',
                'meeting_type': 'Sprint Planning',
                'agenda': 'Review backlog and assign milestones',
                'meeting_date': future_day,
                'start_time': '10:00',
                'end_time': '11:00',
                'invited_participant_ids': [self.client_a.id, self.fl_a.id],
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        mt = create_res.data['meeting']
        room_name = mt['room_name']
        self.assertTrue(room_name.startswith(f'freematch-p{self.proj_a.id}-'))
        self.assertEqual(mt['status'], 'Scheduled')

        # Notifications created for invited Client & Freelancer (exactly 1 invite each)
        self.assertEqual(
            Notification.objects.filter(user=self.client_a, notification_type='meeting', source_id=f"meeting_{mt['id']}").count(),
            1,
        )
        self.assertEqual(
            Notification.objects.filter(user=self.fl_a, notification_type='meeting', source_id=f"meeting_{mt['id']}").count(),
            1,
        )

        # Reject duplicate room identifier -> 409 Conflict
        dup_room_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/meetings/',
            {
                'title': 'Duplicate Room Test',
                'meeting_type': 'Daily Scrum',
                'meeting_date': future_day,
                'start_time': '15:00',
                'end_time': '15:30',
                'room_name': room_name,
            },
            format='json',
        )
        self.assertEqual(dup_room_res.status_code, status.HTTP_409_CONFLICT)

        # Reject overlapping schedule conflict for same participant -> 400
        conflict_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/meetings/',
            {
                'title': 'Overlapping Meeting',
                'meeting_type': 'Other',
                'meeting_date': future_day,
                'start_time': '10:30',
                'end_time': '11:30',
                'invited_participant_ids': [self.fl_a.id],
            },
            format='json',
        )
        self.assertEqual(conflict_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Edit meeting to past date rejected -> 400; edit agenda -> 200
        self.assertEqual(
            self.client.patch(
                f"/api/scrum-master/projects/{self.proj_a.id}/meetings/{mt['id']}/",
                {'meeting_date': past_day},
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        upd_res = self.client.patch(
            f"/api/scrum-master/projects/{self.proj_a.id}/meetings/{mt['id']}/",
            {'agenda': 'Updated planning agenda'},
            format='json',
        )
        self.assertEqual(upd_res.status_code, status.HTTP_200_OK)

        cancel_res = self.client.post(
            f"/api/scrum-master/projects/{self.proj_a.id}/meetings/{mt['id']}/cancel/"
        )
        self.assertEqual(cancel_res.status_code, status.HTTP_200_OK)
        self.assertEqual(cancel_res.data['meeting']['status'], 'Cancelled')
        self.assertTrue(
            Notification.objects.filter(
                user=self.fl_a,
                notification_type='meeting',
                title__startswith='Meeting Cancelled:',
            ).exists()
        )

    def test_participant_access_attendance_minutes_and_action_items(self):
        soon_dt = timezone.localtime() + timedelta(minutes=5)
        soon_date = soon_dt.date().isoformat()
        soon_time = soon_dt.strftime('%H:%M')
        sm_tok = self._login('sm_s5_a', 'ScrumPass123!', 'scrum_master')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm_tok}')

        create_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/meetings/',
            {
                'title': 'Daily Scrum Check-in',
                'meeting_type': 'Daily Scrum',
                'agenda': 'Track sprint progress and blockers',
                'meeting_date': soon_date,
                'start_time': soon_time,
                'invited_participant_ids': [self.client_a.id, self.fl_a.id],
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        mt_id = create_res.data['meeting']['id']

        # Unauthenticated requests rejected
        self.client.credentials()
        self.assertIn(
            self.client.post(f'/api/meetings/{mt_id}/join/').status_code,
            (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
        )

        # Client B (not owner of proj_a) & Freelancer B (not contracted on proj_a) CANNOT view or join -> 403
        for uname, pw, role in [
            ('client_s5_b', 'ClientPass123!', 'client'),
            ('fl_s5_b', 'FreelancerPass123!', 'freelancer'),
            ('sm_s5_b', 'ScrumPass123!', 'scrum_master'),
        ]:
            self.client.credentials()
            tok = self._login(uname, pw, role)
            self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {tok}')
            self.assertEqual(self.client.get(f'/api/meetings/{mt_id}/').status_code, status.HTTP_403_FORBIDDEN)
            self.assertEqual(self.client.post(f'/api/meetings/{mt_id}/join/').status_code, status.HTTP_403_FORBIDDEN)
            self.assertEqual(self.client.get(f'/api/meetings/{mt_id}/minutes/').status_code, status.HTTP_403_FORBIDDEN)

        # Contracted Freelancer A views meeting in /api/meetings/my/, joins, and leaves -> attendance recorded
        fl_tok = self._login('fl_s5_a', 'FreelancerPass123!', 'freelancer')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {fl_tok}')

        my_fl = self.client.get('/api/meetings/my/')
        self.assertEqual(my_fl.status_code, status.HTTP_200_OK)
        self.assertEqual([m['id'] for m in my_fl.data['meetings']], [mt_id])

        join_fl = self.client.post(f'/api/meetings/{mt_id}/join/')
        self.assertEqual(join_fl.status_code, status.HTTP_200_OK)
        self.assertEqual(join_fl.data['jitsi']['room_name'], create_res.data['meeting']['room_name'])
        self.assertEqual(join_fl.data['attendance']['status'], 'Joined')
        self.assertIsNotNone(join_fl.data['attendance']['joined_at'])
        self.assertEqual(join_fl.data['meeting']['status'], 'Ongoing')

        leave_fl = self.client.post(f'/api/meetings/{mt_id}/leave/')
        self.assertEqual(leave_fl.status_code, status.HTTP_200_OK)
        self.assertEqual(leave_fl.data['attendance']['status'], 'Left')
        self.assertIsNotNone(leave_fl.data['attendance']['left_at'])

        # Freelancer CANNOT schedule meetings or author minutes -> 403
        self.assertEqual(
            self.client.post(
                f'/api/meetings/{mt_id}/minutes/',
                {'summary': 'Unauthorized edit'},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Client A views & joins own project meeting, cannot edit minutes
        cl_tok = self._login('client_s5_a', 'ClientPass123!', 'client')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {cl_tok}')
        my_cl = self.client.get('/api/meetings/my/')
        self.assertEqual([m['id'] for m in my_cl.data['meetings']], [mt_id])
        self.assertEqual(self.client.post(f'/api/meetings/{mt_id}/join/').status_code, status.HTTP_200_OK)
        self.assertEqual(
            self.client.post(f'/api/meetings/{mt_id}/minutes/', {'summary': 'Client write'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Scrum Master writes manual minutes, creates Action Item linked to ScrumTask, updates attendance
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm_tok}')
        min_res = self.client.post(
            f'/api/meetings/{mt_id}/minutes/',
            {
                'summary': 'Reviewed sprint velocity and demo milestone.',
                'discussion_points': 'API endpoints completed; frontend testing pending.',
                'decisions_made': 'Freeze schema before Friday demo.',
            },
            format='json',
        )
        self.assertEqual(min_res.status_code, status.HTTP_201_CREATED)

        ai_deadline = (timezone.localdate() + timedelta(days=3)).isoformat()
        ai_res = self.client.post(
            f'/api/meetings/{mt_id}/action-items/',
            {
                'title': 'Finalize Demo Script',
                'responsible_person_id': self.fl_a.id,
                'scrum_task_id': self.task_a.id,
                'deadline': ai_deadline,
            },
            format='json',
        )
        self.assertEqual(ai_res.status_code, status.HTTP_201_CREATED)
        ai_id = ai_res.data['action_item']['id']
        self.assertEqual(ai_res.data['action_item']['scrum_task_id'], self.task_a.id)

        # Client A can view recorded minutes & action items
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {cl_tok}')
        view_min = self.client.get(f'/api/meetings/{mt_id}/minutes/')
        self.assertEqual(view_min.status_code, status.HTTP_200_OK)
        self.assertEqual(view_min.data['minutes']['decisions_made'], 'Freeze schema before Friday demo.')
        self.assertEqual(len(view_min.data['action_items']), 1)

        # Responsible Freelancer A can update Action Item status, Client A cannot
        self.assertEqual(
            self.client.patch(f'/api/meetings/{mt_id}/action-items/{ai_id}/', {'status': 'Completed'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {fl_tok}')
        self.assertEqual(
            self.client.patch(f'/api/meetings/{mt_id}/action-items/{ai_id}/', {'status': 'Completed'}, format='json').status_code,
            status.HTTP_200_OK,
        )

    def test_jitsi_join_config_normalization_and_jwt_domain_guard(self):
        from unittest.mock import patch
        soon_dt = timezone.localtime() + timedelta(minutes=5)
        soon_date = soon_dt.date().isoformat()
        soon_time = soon_dt.strftime('%H:%M')
        sm_tok = self._login('sm_s5_a', 'ScrumPass123!', 'scrum_master')
        fl_tok = self._login('fl_s5_a', 'FreelancerPass123!', 'freelancer')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm_tok}')

        create_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/meetings/',
            {
                'title': 'Jitsi Config Guard Test',
                'meeting_type': 'Daily Scrum',
                'meeting_date': soon_date,
                'start_time': soon_time,
                'invited_participant_ids': [self.client_a.id, self.fl_a.id],
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        mt_id = create_res.data['meeting']['id']

        # 1. Public meet.jit.si with accidentally configured HS256 JWT creds must normalize domain and suppress JWT
        with patch.dict(os.environ, {
            'JITSI_DOMAIN': 'https://meet.jit.si/',
            'JITSI_APP_ID': 'test-app-id',
            'JITSI_APP_SECRET': 'super-secret-value-never-leak',
        }, clear=False):
            join_pub = self.client.post(f'/api/meetings/{mt_id}/join/')
            self.assertEqual(join_pub.status_code, status.HTTP_200_OK)
            j_cfg = join_pub.data['jitsi']
            self.assertEqual(j_cfg['jitsi_domain'], 'meet.jit.si')
            self.assertIsNone(j_cfg['jwt'])
            self.assertEqual(j_cfg['jitsi_security_mode'], 'public_domain_jwt_ignored')
            self.assertFalse(j_cfg['is_moderator'])
            self.assertNotIn('super-secret-value-never-leak', str(join_pub.data))
            self.assertNotIn('test-app-id', str(join_pub.data))

        # 2. Custom self-hosted domain with JWT creds generates HS256 JWT and sets moderator strictly for SM
        with patch.dict(os.environ, {
            'JITSI_DOMAIN': 'https://jitsi.example.com/some-path',
            'JITSI_APP_ID': 'freematch-app',
            'JITSI_APP_SECRET': 'self-hosted-secret-key',
        }, clear=False):
            join_sm = self.client.post(f'/api/meetings/{mt_id}/join/')
            self.assertEqual(join_sm.status_code, status.HTTP_200_OK)
            self.assertEqual(join_sm.data['jitsi']['jitsi_domain'], 'jitsi.example.com')
            self.assertEqual(join_sm.data['jitsi']['jitsi_security_mode'], 'jwt_authenticated')
            self.assertTrue(join_sm.data['jitsi']['is_moderator'])
            self.assertIsNotNone(join_sm.data['jitsi']['jwt'])
            self.assertNotIn('self-hosted-secret-key', str(join_sm.data))

            self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {fl_tok}')
            join_fl = self.client.post(f'/api/meetings/{mt_id}/join/')
            self.assertEqual(join_fl.status_code, status.HTTP_200_OK)
            self.assertFalse(join_fl.data['jitsi']['is_moderator'])
            self.assertIsNotNone(join_fl.data['jitsi']['jwt'])

    def test_meeting_optional_end_time_end_meeting_durations_and_access_control(self):
        future_day = (timezone.localdate() + timedelta(days=2)).isoformat()
        sm_a_tok = self._login('sm_s5_a', 'ScrumPass123!', 'scrum_master')
        sm_b_tok = self._login('sm_s5_b', 'ScrumPass123!', 'scrum_master')
        cl_a_tok = self._login('client_s5_a', 'ClientPass123!', 'client')
        fl_a_tok = self._login('fl_s5_a', 'FreelancerPass123!', 'freelancer')

        # 1. Schedule a meeting WITHOUT end_time
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm_a_tok}')
        create_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/meetings/',
            {
                'title': 'Open-Ended Architecture Sync',
                'meeting_type': 'Project Discussion',
                'agenda': 'Discuss schema and release cadence',
                'meeting_date': future_day,
                'start_time': '10:00',
                'invited_participant_ids': [self.client_a.id, self.fl_a.id],
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        mt1 = create_res.data['meeting']
        mt1_id = mt1['id']
        self.assertIsNone(mt1['end_time'])
        self.assertIsNone(mt1['actual_end_time'])
        self.assertIsNone(mt1['actual_duration_minutes'])

        # Participant conflict check still detects overlapping start windows when existing meeting has no end_time
        conflict_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/meetings/',
            {
                'title': 'Conflicting Sync',
                'meeting_type': 'Daily Scrum',
                'meeting_date': future_day,
                'start_time': '10:15',
                'invited_participant_ids': [self.fl_a.id],
            },
            format='json',
        )
        self.assertEqual(conflict_res.status_code, status.HTTP_400_BAD_REQUEST)

        # 2. Cannot join > 15 minutes before scheduled start; once within join window, SM joins -> Ongoing
        early_join = self.client.post(f'/api/meetings/{mt1_id}/join/')
        self.assertEqual(early_join.status_code, status.HTTP_400_BAD_REQUEST)
        now_local = timezone.localtime()
        Meeting.objects.filter(id=mt1_id).update(
            meeting_date=now_local.date(),
            start_time=now_local.time().replace(second=0, microsecond=0),
        )
        join_sm = self.client.post(f'/api/meetings/{mt1_id}/join/')
        self.assertEqual(join_sm.status_code, status.HTTP_200_OK)
        self.assertEqual(join_sm.data['meeting']['status'], 'Ongoing')
        self.assertIsNotNone(join_sm.data['meeting']['actual_start_time'])

        # 3. Client, Freelancer, and unassigned Scrum Master CANNOT end the meeting
        for denied_tok in (cl_a_tok, fl_a_tok, sm_b_tok):
            self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {denied_tok}')
            end_denied = self.client.post(f'/api/scrum-master/projects/{self.proj_a.id}/meetings/{mt1_id}/end/')
            self.assertEqual(end_denied.status_code, status.HTTP_403_FORBIDDEN)

        # 4. Individual participant leaving must NOT complete the meeting
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {fl_a_tok}')
        self.assertEqual(self.client.post(f'/api/meetings/{mt1_id}/join/').status_code, status.HTTP_200_OK)
        leave_fl = self.client.post(f'/api/meetings/{mt1_id}/leave/')
        self.assertEqual(leave_fl.status_code, status.HTTP_200_OK)
        self.assertEqual(leave_fl.data['meeting']['status'], 'Ongoing')
        self.assertEqual(Meeting.objects.get(id=mt1_id).status, 'Ongoing')

        # 5. End meeting after 5 minutes
        five_mins_ago = timezone.now() - timedelta(minutes=5)
        Meeting.objects.filter(id=mt1_id).update(actual_start_time=five_mins_ago)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm_a_tok}')
        end_res_5 = self.client.post(f'/api/scrum-master/projects/{self.proj_a.id}/meetings/{mt1_id}/end/')
        self.assertEqual(end_res_5.status_code, status.HTTP_200_OK)
        ended_mt1 = end_res_5.data['meeting']
        self.assertEqual(ended_mt1['status'], 'Completed')
        self.assertEqual(ended_mt1['actual_duration_minutes'], 5)
        self.assertIsNotNone(ended_mt1['actual_end_time'])
        self.assertEqual(ended_mt1['ended_by_id'], self.sm_a.id)
        original_end_ts = ended_mt1['actual_end_time']

        # Repeated end request rejected and original timestamp/duration preserved
        repeat_end = self.client.post(f'/api/scrum-master/projects/{self.proj_a.id}/meetings/{mt1_id}/end/')
        self.assertEqual(repeat_end.status_code, status.HTTP_400_BAD_REQUEST)
        mt1_db = Meeting.objects.get(id=mt1_id)
        self.assertEqual(mt1_db.actual_end_time.isoformat(), original_end_ts)
        self.assertEqual(mt1_db.actual_duration_minutes, 5)

        # Completed meetings cannot be joined again
        for tok in (sm_a_tok, cl_a_tok, fl_a_tok):
            self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {tok}')
            rejoin = self.client.post(f'/api/meetings/{mt1_id}/join/')
            self.assertEqual(rejoin.status_code, status.HTTP_400_BAD_REQUEST)

        # Attendance, minutes, and action items remain preserved / operational after completion
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm_a_tok}')
        att_res = self.client.get(f'/api/meetings/{mt1_id}/attendance/')
        self.assertEqual(att_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(att_res.data['attendance']), 3)
        att_statuses = {a['participant_id']: a['status'] for a in att_res.data['attendance']}
        self.assertEqual(att_statuses.get(self.sm_a.id), 'Joined')
        self.assertEqual(att_statuses.get(self.fl_a.id), 'Left')
        self.assertEqual(att_statuses.get(self.client_a.id), 'Invited')
        min_res = self.client.post(
            f'/api/meetings/{mt1_id}/minutes/',
            {
                'summary': 'Reviewed architecture without fixed end time.',
                'decisions_made': 'Approved API contract.',
            },
            format='json',
        )
        self.assertEqual(min_res.status_code, status.HTTP_201_CREATED)
        ai_res = self.client.post(
            f'/api/meetings/{mt1_id}/action-items/',
            {
                'title': 'Verify migration script',
                'responsible_person_id': self.fl_a.id,
            },
            format='json',
        )
        self.assertEqual(ai_res.status_code, status.HTTP_201_CREATED)

        # 6. End meetings after 10 minutes and 30 minutes
        for start_str, mins in (('13:00', 10), ('16:00', 30)):
            mt_create = self.client.post(
                f'/api/scrum-master/projects/{self.proj_a.id}/meetings/',
                {
                    'title': f'Sprint Check ({mins}m)',
                    'meeting_type': 'Daily Scrum',
                    'meeting_date': future_day,
                    'start_time': start_str,
                    'invited_participant_ids': [self.client_a.id, self.fl_a.id],
                },
                format='json',
            )
            self.assertEqual(mt_create.status_code, status.HTTP_201_CREATED)
            mid = mt_create.data['meeting']['id']
            now_local_loop = timezone.localtime()
            Meeting.objects.filter(id=mid).update(
                meeting_date=now_local_loop.date(),
                start_time=now_local_loop.time().replace(second=0, microsecond=0),
            )
            self.assertEqual(self.client.post(f'/api/meetings/{mid}/join/').status_code, status.HTTP_200_OK)
            Meeting.objects.filter(id=mid).update(actual_start_time=timezone.now() - timedelta(minutes=mins))
            end_res = self.client.post(f'/api/scrum-master/projects/{self.proj_a.id}/meetings/{mid}/end/')
            self.assertEqual(end_res.status_code, status.HTTP_200_OK)
            self.assertEqual(end_res.data['meeting']['status'], 'Completed')
            self.assertEqual(end_res.data['meeting']['actual_duration_minutes'], mins)

        # 7. Stage 6 report JSON and PDF reflect completed meetings and actual duration
        rep_res = self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/reports/summary/')
        self.assertEqual(rep_res.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(rep_res.data.get('meetings', [])), 3)
        durations = {m['id']: m['actual_duration_minutes'] for m in rep_res.data['meetings']}
        self.assertEqual(durations.get(mt1_id), 5)

        pdf_res = self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/reports/pdf/?report_type=project')
        self.assertEqual(pdf_res.status_code, status.HTTP_200_OK)
        self.assertEqual(pdf_res['Content-Type'], 'application/pdf')

    def test_reminders_availability_window_invited_only_and_management_command(self):
        from unittest.mock import patch
        from zoneinfo import ZoneInfo
        from django.core.management import call_command
        from api.views import process_due_meeting_reminders

        ist = ZoneInfo('Asia/Kolkata')
        base_now = timezone.now().astimezone(ist).replace(second=0, microsecond=0)
        sched_dt = base_now + timedelta(hours=2)
        sched_date = sched_dt.date().isoformat()
        sched_time = sched_dt.strftime('%H:%M')

        sm_a_tok = self._login('sm_s5_a', 'ScrumPass123!', 'scrum_master')
        fl_a_tok = self._login('fl_s5_a', 'FreelancerPass123!', 'freelancer')
        cl_a_tok = self._login('client_s5_a', 'ClientPass123!', 'client')

        # 1. Manual status override rejected on create; defaults to Scheduled automatically
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm_a_tok}')
        bad_status = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/meetings/',
            {
                'title': 'Bad Status Create',
                'meeting_type': 'Daily Scrum',
                'meeting_date': sched_date,
                'start_time': sched_time,
                'status': 'Completed',
            },
            format='json',
        )
        self.assertEqual(bad_status.status_code, status.HTTP_400_BAD_REQUEST)

        # Invite ONLY Freelancer A (exclude Client A from this meeting)
        create_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/meetings/',
            {
                'title': 'Availability & Reminder Sync',
                'meeting_type': 'Sprint Planning',
                'meeting_date': sched_date,
                'start_time': sched_time,
                'invited_participant_ids': [self.fl_a.id],
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        mt = create_res.data['meeting']
        mt_id = mt['id']
        self.assertEqual(mt['status'], 'Scheduled')
        self.assertFalse(mt['can_join'])
        self.assertEqual(mt['availability_state'], 'upcoming')

        # Invited Freelancer A receives scheduling notification with title, project name, date, and start time
        fl_sched_notif = Notification.objects.filter(
            user=self.fl_a,
            notification_type='meeting',
            title__startswith='Meeting Scheduled:',
        ).first()
        self.assertIsNotNone(fl_sched_notif)
        self.assertIn('Availability & Reminder Sync', fl_sched_notif.title)
        self.assertIn(self.proj_a.title, fl_sched_notif.message)
        self.assertIn(sched_date, fl_sched_notif.message)
        self.assertIn(sched_time, fl_sched_notif.message)

        # Non-invited Client A did NOT receive scheduling notification and CANNOT view/join meeting -> 403
        self.assertFalse(
            Notification.objects.filter(user=self.client_a, source_id=f'meeting_{mt_id}').exists()
        )
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {cl_a_tok}')
        self.assertEqual(self.client.get(f'/api/meetings/{mt_id}/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.post(f'/api/meetings/{mt_id}/join/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual([m['id'] for m in self.client.get('/api/meetings/my/').data['meetings']], [])

        # Ordinary participants cannot PATCH/update or end meetings
        self.assertEqual(
            self.client.patch(
                f'/api/scrum-master/projects/{self.proj_a.id}/meetings/{mt_id}/',
                {'title': 'Hacked'},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # 2. Availability Window Checks
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {fl_a_tok}')
        exact_sched = sched_dt.replace(second=0, microsecond=0)

        # 16 minutes before -> rejected (400) & reminder does NOT fire
        t_16m = exact_sched - timedelta(minutes=16)
        with patch('django.utils.timezone.now', return_value=t_16m):
            self.assertEqual(self.client.post(f'/api/meetings/{mt_id}/join/').status_code, status.HTTP_400_BAD_REQUEST)
            self.assertFalse(self.client.get(f'/api/meetings/{mt_id}/').data['meeting']['can_join'])
        res_16m = process_due_meeting_reminders(now=t_16m)
        self.assertEqual(res_16m['reminders_15m_sent'], 0)

        # Exactly 15 minutes before -> reminder sent (to invited SM + FL even if logged out) AND joining available
        t_15m = exact_sched - timedelta(minutes=15)
        res_15m = process_due_meeting_reminders(now=t_15m)
        self.assertEqual(res_15m['reminders_15m_sent'], 1)
        self.assertEqual(
            Notification.objects.filter(user=self.fl_a, title__startswith='Meeting in 15 Minutes:').count(),
            1,
        )
        self.assertEqual(
            Notification.objects.filter(user=self.sm_a, title__startswith='Meeting in 15 Minutes:').count(),
            1,
        )
        self.assertFalse(
            Notification.objects.filter(user=self.client_a, title__startswith='Meeting in 15 Minutes:').exists()
        )
        # Re-running at -10m is strictly idempotent (zero duplicates)
        res_dup = process_due_meeting_reminders(now=exact_sched - timedelta(minutes=10))
        self.assertEqual(res_dup['notifications_created'], 0)
        self.assertEqual(
            Notification.objects.filter(user=self.fl_a, title__startswith='Meeting in 15 Minutes:').count(),
            1,
        )

        # Verify join succeeds at -15m -> wait: don't flip Ongoing before testing rescheduled/start reminders!
        with patch('django.utils.timezone.now', return_value=t_15m):
            meta_15m = self.client.get(f'/api/meetings/{mt_id}/').data['meeting']
            self.assertTrue(meta_15m['can_join'])
            self.assertEqual(meta_15m['availability_state'], 'ready_early')

        # 3. Updating scheduled time resets reminder tracking & sends update notification using latest schedule
        new_sched_dt = exact_sched + timedelta(hours=2)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm_a_tok}')
        # Reject manual status change to Completed via PATCH
        self.assertEqual(
            self.client.patch(
                f'/api/scrum-master/projects/{self.proj_a.id}/meetings/{mt_id}/',
                {'status': 'Completed'},
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        upd_res = self.client.patch(
            f'/api/scrum-master/projects/{self.proj_a.id}/meetings/{mt_id}/',
            {
                'meeting_date': new_sched_dt.date().isoformat(),
                'start_time': new_sched_dt.strftime('%H:%M'),
            },
            format='json',
        )
        self.assertEqual(upd_res.status_code, status.HTTP_200_OK)
        self.assertTrue(
            Notification.objects.filter(user=self.fl_a, title__startswith='Meeting Updated:').exists()
        )

        # Old start time no longer triggers start reminder; new_sched - 15m triggers updated 15m reminder
        self.assertEqual(process_due_meeting_reminders(now=exact_sched)['reminders_start_sent'], 0)
        res_new_15m = process_due_meeting_reminders(now=new_sched_dt - timedelta(minutes=15))
        self.assertEqual(res_new_15m['reminders_15m_sent'], 1)

        # At new scheduled start -> management command sends start-time reminder cleanly
        with patch('django.utils.timezone.now', return_value=new_sched_dt):
            call_command('send_meeting_reminders')
        self.assertEqual(
            Notification.objects.filter(user=self.fl_a, title__startswith='Meeting Starting Now:').count(),
            1,
        )
        with patch('django.utils.timezone.now', return_value=new_sched_dt):
            call_command('send_meeting_reminders')
        self.assertEqual(
            Notification.objects.filter(user=self.fl_a, title__startswith='Meeting Starting Now:').count(),
            1,
        )

        # Join at new_sched_dt succeeds -> Ongoing; SM can join Ongoing; End -> Completed; Completed/Cancelled rejected
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {fl_a_tok}')
        with patch('django.utils.timezone.now', return_value=new_sched_dt):
            join_res = self.client.post(f'/api/meetings/{mt_id}/join/')
            self.assertEqual(join_res.status_code, status.HTTP_200_OK)
            self.assertEqual(join_res.data['meeting']['status'], 'Ongoing')

        # 4. Cancelled meetings never receive upcoming reminders and reject joins
        c_sched = new_sched_dt + timedelta(hours=3)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm_a_tok}')
        c_res = self.client.post(
            f'/api/scrum-master/projects/{self.proj_a.id}/meetings/',
            {
                'title': 'Cancelled Reminder Guard',
                'meeting_type': 'Daily Scrum',
                'meeting_date': c_sched.date().isoformat(),
                'start_time': c_sched.strftime('%H:%M'),
                'invited_participant_ids': [self.client_a.id, self.fl_a.id],
            },
            format='json',
        )
        self.assertEqual(c_res.status_code, status.HTTP_201_CREATED)
        cid = c_res.data['meeting']['id']
        self.assertEqual(
            self.client.post(f'/api/scrum-master/projects/{self.proj_a.id}/meetings/{cid}/cancel/').status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(process_due_meeting_reminders(now=c_sched - timedelta(minutes=15))['reminders_15m_sent'], 0)
        self.assertEqual(process_due_meeting_reminders(now=c_sched)['reminders_start_sent'], 0)
        self.assertEqual(self.client.post(f'/api/meetings/{cid}/join/').status_code, status.HTTP_400_BAD_REQUEST)


class ScrumMasterStage6Tests(APITestCase):
    def setUp(self):
        self.admin_user = User.objects.create_user(
            username='admin_stage6',
            email='admin6@freematch.ai',
            password='Password123!',
            first_name='Stage6',
            last_name='Admin',
            is_staff=True,
            is_superuser=True,
        )
        UserProfile.objects.create(user=self.admin_user, role='admin', verified=True)

        self.client_a = User.objects.create_user(
            username='client_s6_a',
            email='client6a@freematch.ai',
            password='ClientPass123!',
            first_name='ClientSix',
            last_name='Alpha',
        )
        UserProfile.objects.create(user=self.client_a, role='client', company_name='Alpha Corp', verified=True)

        self.fl_a = User.objects.create_user(
            username='fl_s6_a',
            email='fl6a@freematch.ai',
            password='FreelancerPass123!',
            first_name='Asha',
            last_name='Dev',
        )
        UserProfile.objects.create(user=self.fl_a, role='freelancer', verified=True)
        FreelancerProfile.objects.create(user=self.fl_a, title='Full Stack Dev')

        self.fl_b = User.objects.create_user(
            username='fl_s6_b',
            email='fl6b@freematch.ai',
            password='FreelancerPass123!',
            first_name='External',
            last_name='Worker',
        )
        UserProfile.objects.create(user=self.fl_b, role='freelancer', verified=True)

        self.sm_a = User.objects.create_user(
            username='sm_s6_a',
            email='sm6a@freematch.ai',
            password='ScrumPass123!',
            first_name='Vikram',
            last_name='ReportSM',
        )
        UserProfile.objects.create(user=self.sm_a, role='scrum_master', verified=True)

        self.sm_b = User.objects.create_user(
            username='sm_s6_b',
            email='sm6b@freematch.ai',
            password='ScrumPass123!',
            first_name='Other',
            last_name='SM',
        )
        UserProfile.objects.create(user=self.sm_b, role='scrum_master', verified=True)

        self.category = SkillCategory.objects.create(name='Analytics Stack')

        self.proj_a = Project.objects.create(
            client=self.client_a,
            category=self.category,
            title='Stage6 Analytics Project',
            description='Factual sprint and freelancer analytics',
            budget='₹25,000',
            duration='1 Month',
            approval_status='Approved',
            status='In Progress',
        )
        self.proj_b = Project.objects.create(
            client=self.client_a,
            category=self.category,
            title='Stage6 Unassigned Project',
            description='Assigned to sm_b only',
            budget='₹10,000',
            duration='2 Weeks',
            approval_status='Approved',
            status='Open',
        )

        self.contract_a = Contract.objects.create(
            contract_id='FMCT-S6-A',
            project=self.proj_a,
            client=self.client_a,
            freelancer=self.fl_a,
            freelancer_name='Asha Dev',
            project_name=self.proj_a.title,
            status='Active',
            agreed_amount='₹25,000',
        )
        self.contract_b = Contract.objects.create(
            contract_id='FMCT-S6-B',
            project=self.proj_b,
            client=self.client_a,
            freelancer=self.fl_b,
            freelancer_name='External Worker',
            project_name=self.proj_b.title,
            status='Active',
            agreed_amount='₹10,000',
        )

        ContractMilestone.objects.create(
            contract=self.contract_a,
            milestone_number=1,
            title='Architecture Setup',
            amount='₹10,000',
            status='Paid',
        )
        ContractMilestone.objects.create(
            contract=self.contract_a,
            milestone_number=2,
            title='Final Deployment',
            amount='₹15,000',
            status='In Progress',
        )

        ScrumAssignment.objects.create(project=self.proj_a, scrum_master=self.sm_a, assigned_by=self.admin_user)
        ScrumAssignment.objects.create(project=self.proj_b, scrum_master=self.sm_b, assigned_by=self.admin_user)

        today = timezone.localdate()
        self.sprint_1 = Sprint.objects.create(
            project=self.proj_a,
            created_by=self.sm_a,
            name='Sprint 1',
            objective='Foundation',
            start_date=today - timedelta(days=7),
            end_date=today + timedelta(days=6),
            status='Active',
        )
        self.sprint_2 = Sprint.objects.create(
            project=self.proj_a,
            created_by=self.sm_a,
            name='Sprint 2',
            objective='Polish',
            start_date=today + timedelta(days=7),
            end_date=today + timedelta(days=20),
            status='Planned',
        )

        # Tasks in Sprint 1 (4 tasks: 2 Done, 1 In Progress overdue, 1 Blocked)
        self.t1 = ScrumTask.objects.create(
            project=self.proj_a, sprint=self.sprint_1, assigned_freelancer=self.fl_a,
            created_by=self.sm_a, title='Task Done 1', priority='High', status='Done',
            due_date=today,
        )
        self.t2 = ScrumTask.objects.create(
            project=self.proj_a, sprint=self.sprint_1, assigned_freelancer=self.fl_a,
            created_by=self.sm_a, title='Task Done 2', priority='Medium', status='Done',
            due_date=today + timedelta(days=2),
        )
        self.t3 = ScrumTask.objects.create(
            project=self.proj_a, sprint=self.sprint_1, assigned_freelancer=self.fl_a,
            created_by=self.sm_a, title='Task Overdue InProg', priority='Critical', status='In Progress',
            due_date=today - timedelta(days=1),
        )
        self.t4 = ScrumTask.objects.create(
            project=self.proj_a, sprint=self.sprint_1, assigned_freelancer=self.fl_a,
            created_by=self.sm_a, title='Task Blocked', priority='Low', status='Blocked',
            blocker_description='Waiting on external spec', due_date=today + timedelta(days=4),
        )
        ScrumTaskUpdate.objects.create(task=self.t1, author=self.fl_a, comment='Done verified', status_at_update='Done')

    def _login(self, identifier, password, role):
        res = self.client.post(
            '/api/auth/login/',
            {'identifier': identifier, 'password': password, 'role': role},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        return res.data['token']

    def test_report_calculations_sprint_freelancer_isolation_and_trends(self):
        sm_tok = self._login('sm_s6_a', 'ScrumPass123!', 'scrum_master')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm_tok}')

        res = self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/reports/summary/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        # Project summary
        ps = res.data['project_summary']
        self.assertEqual(ps['title'], 'Stage6 Analytics Project')
        self.assertEqual(ps['client']['user_id'], 'client_s6_a')
        self.assertEqual(ps['overall_progress'], 40)  # 10k paid / 25k total milestone
        self.assertEqual(ps['scrum_task_completion_percentage'], 50)  # 2 Done / 4 Total
        self.assertEqual(len(ps['milestones']), 2)

        # Sprint summary & Sprint 1 calculation
        self.assertEqual(res.data['sprint_summary']['total_sprints'], 2)
        self.assertEqual(res.data['sprint_summary']['active_sprints'], 1)
        self.assertEqual(res.data['sprint_summary']['planned_sprints'], 1)
        sp1 = next(s for s in res.data['sprints'] if s['name'] == 'Sprint 1')
        self.assertEqual(sp1['total_tasks'], 4)
        self.assertEqual(sp1['completed_tasks'], 2)
        self.assertEqual(sp1['in_progress_tasks'], 1)
        self.assertEqual(sp1['blocked_tasks'], 1)
        self.assertEqual(sp1['overdue_tasks'], 1)
        self.assertEqual(sp1['completion_percentage'], 50)
        self.assertEqual(sp1['tasks_completed_in_period'], 2)

        # Task analytics
        ta = res.data['task_analytics']
        self.assertEqual(ta['total'], 4)
        self.assertEqual(ta['done'], 2)
        self.assertEqual(ta['blocked'], 1)
        self.assertEqual(ta['overdue'], 1)
        self.assertEqual(ta['pending'], 2)

        # Freelancer performance (strictly contracted fl_a, NEVER fl_b)
        fl_list = res.data['freelancer_performance']
        self.assertEqual([f['user_id'] for f in fl_list], ['fl_s6_a'])
        fl_a_rep = fl_list[0]
        self.assertEqual(fl_a_rep['assigned_tasks'], 4)
        self.assertEqual(fl_a_rep['completed_tasks'], 2)
        self.assertEqual(fl_a_rep['blocked_tasks'], 1)
        self.assertEqual(fl_a_rep['overdue_tasks'], 1)
        self.assertEqual(fl_a_rep['completion_percentage'], 50)
        self.assertEqual(fl_a_rep['updates_count'], 1)

        # Activity trends non-empty
        self.assertTrue(len(res.data['activity_trends']) >= 1)

        # Individual report endpoints work
        self.assertEqual(self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/reports/sprints/').status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/reports/tasks/').status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/reports/freelancers/').status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/reports/trends/').status_code, status.HTTP_200_OK)

    def test_date_filtering_empty_states_and_pdf_generation(self):
        sm_tok = self._login('sm_s6_a', 'ScrumPass123!', 'scrum_master')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sm_tok}')

        today = timezone.localdate()
        # Reject invalid reversed date range -> 400
        self.assertEqual(
            self.client.get(
                f'/api/scrum-master/projects/{self.proj_a.id}/reports/summary/?start_date={today.isoformat()}&end_date={(today - timedelta(days=5)).isoformat()}'
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Reject filtering by an uncontracted freelancer -> 400
        self.assertEqual(
            self.client.get(
                f'/api/scrum-master/projects/{self.proj_a.id}/reports/summary/?freelancer_id={self.fl_b.id}'
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Filter to future range with no tasks -> clean empty report (0 tasks, 0%)
        fut_start = (today + timedelta(days=60)).isoformat()
        fut_end = (today + timedelta(days=90)).isoformat()
        empty_res = self.client.get(
            f'/api/scrum-master/projects/{self.proj_a.id}/reports/summary/?start_date={fut_start}&end_date={fut_end}'
        )
        self.assertEqual(empty_res.status_code, status.HTTP_200_OK)
        self.assertEqual(empty_res.data['task_analytics']['total'], 0)
        self.assertEqual(empty_res.data['task_analytics']['completion_percentage'], 0)
        self.assertEqual(empty_res.data['sprints'], [])

        # Status & priority filter
        blocked_res = self.client.get(
            f'/api/scrum-master/projects/{self.proj_a.id}/reports/tasks/?status=Blocked&priority=Low'
        )
        self.assertEqual(blocked_res.status_code, status.HTTP_200_OK)
        self.assertEqual(blocked_res.data['task_analytics']['total'], 1)
        self.assertEqual(blocked_res.data['tasks'][0]['title'], 'Task Blocked')

        # PDF download for project, sprint, and freelancer reports
        for rtype in ('project', 'sprint', 'freelancer'):
            pdf_res = self.client.get(
                f'/api/scrum-master/projects/{self.proj_a.id}/reports/pdf/?report_type={rtype}'
            )
            self.assertEqual(pdf_res.status_code, status.HTTP_200_OK)
            self.assertEqual(pdf_res['Content-Type'], 'application/pdf')
            self.assertTrue(pdf_res.content.startswith(b'%PDF-'))
            self.assertGreater(len(pdf_res.content), 1200)

    def test_stage6_authorization_and_role_restrictions(self):
        # Unauthenticated rejected
        self.client.credentials()
        for url in [
            f'/api/scrum-master/projects/{self.proj_a.id}/reports/summary/',
            f'/api/scrum-master/projects/{self.proj_a.id}/reports/pdf/',
        ]:
            self.assertIn(
                self.client.get(url).status_code,
                (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
            )

        # Unassigned SM (sm_b) cannot access proj_a reports or PDF -> 403
        smb_tok = self._login('sm_s6_b', 'ScrumPass123!', 'scrum_master')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {smb_tok}')
        self.assertEqual(
            self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/reports/summary/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/reports/pdf/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Client, Freelancer, and Admin cannot access SM internal report endpoints -> 403
        for uname, pw, rname in [
            ('client_s6_a', 'ClientPass123!', 'client'),
            ('fl_s6_a', 'FreelancerPass123!', 'freelancer'),
            ('admin_stage6', 'Password123!', 'admin'),
        ]:
            self.client.credentials()
            tok = self._login(uname, pw, rname)
            self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {tok}')
            self.assertEqual(
                self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/reports/summary/').status_code,
                status.HTTP_403_FORBIDDEN,
            )
            self.assertEqual(
                self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/reports/freelancers/').status_code,
                status.HTTP_403_FORBIDDEN,
            )
            self.assertEqual(
                self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/reports/pdf/').status_code,
                status.HTTP_403_FORBIDDEN,
            )

    def test_pdf_generation_wraps_long_titles_and_milestones(self):
        self.proj_a.title = 'Enterprise Multi-Tenant Analytics & Scrum Orchestration Platform (Phase 2 Extended Verification)'
        self.proj_a.save(update_fields=['title'])
        ContractMilestone.objects.filter(contract=self.contract_a).update(
            title='Phase 1: Enterprise Multi-Tenant Analytics & Full Scrum Orchestration Platform Final Deliverables Sign-Off'
        )
        sma_tok = self._login('sm_s6_a', 'ScrumPass123!', 'scrum_master')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {sma_tok}')
        for rtype in ('project', 'sprint', 'freelancer'):
            res = self.client.get(f'/api/scrum-master/projects/{self.proj_a.id}/reports/pdf/?report_type={rtype}')
            self.assertEqual(res.status_code, status.HTTP_200_OK)
            self.assertEqual(res['Content-Type'], 'application/pdf')
            self.assertTrue(res.content.startswith(b'%PDF-'))


class ProductionDataSafetyTests(APITestCase):
    def setUp(self):
        self.cat = SkillCategory.objects.create(name='Web Development')
        self.client_user = User.objects.create_user(
            username='prod_safe_client',
            email='prodclient@freematch.ai',
            password='Password123!',
            first_name='Alan',
            last_name='V B',
        )
        UserProfile.objects.create(user=self.client_user, role='client', verified=True)
        self.sm_user = User.objects.create_user(
            username='prod_safe_sm',
            email='prodsm@freematch.ai',
            password='Password123!',
        )
        UserProfile.objects.create(user=self.sm_user, role='scrum_master', verified=True)
        self.admin_user = User.objects.create_user(
            username='prod_safe_admin',
            email='prodadmin@freematch.ai',
            password='Password123!',
            is_staff=True,
            is_superuser=True,
        )
        UserProfile.objects.create(user=self.admin_user, role='admin', verified=True)
        self.project = Project.objects.create(
            client=self.client_user,
            title='Production Safe Verification Project',
            description='Must persist cleanly across migrations and deployments.',
            budget='₹15,000',
            duration='2 Weeks',
            category=self.cat,
            status='Open',
            approval_status='Approved',
        )
        self.assignment = ScrumAssignment.objects.create(
            project=self.project,
            scrum_master=self.sm_user,
            assigned_by=self.admin_user,
        )

    def test_sync_real_data_endpoint_removed_and_inaccessible_to_all_roles(self):
        from api import views as api_views
        self.assertFalse(hasattr(api_views, 'sync_real_data_api'))

        # Anonymous access denied/removed
        self.assertEqual(self.client.get('/api/sync-real-data/').status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.post('/api/sync-real-data/').status_code, status.HTTP_404_NOT_FOUND)

        # Authenticated roles (client, scrum_master, admin) also cannot trigger any data wipe/reload
        for uname, role in [
            ('prod_safe_client', 'client'),
            ('prod_safe_sm', 'scrum_master'),
            ('prod_safe_admin', 'admin'),
        ]:
            res = self.client.post('/api/auth/login/', {'identifier': uname, 'password': 'Password123!', 'role': role}, format='json')
            self.assertEqual(res.status_code, status.HTTP_200_OK)
            self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['token']}")
            self.assertEqual(self.client.get('/api/sync-real-data/').status_code, status.HTTP_404_NOT_FOUND)
            self.assertEqual(self.client.post('/api/sync-real-data/').status_code, status.HTTP_404_NOT_FOUND)

        # Existing database records remain 100% intact
        self.assertTrue(User.objects.filter(username='prod_safe_client').exists())
        self.assertTrue(User.objects.filter(username='prod_safe_sm').exists())
        self.assertTrue(Project.objects.filter(id=self.project.id).exists())
        self.assertTrue(ScrumAssignment.objects.filter(id=self.assignment.id, released_at__isnull=True).exists())

    def test_deployment_build_sh_has_no_restore_or_reset_commands(self):
        from django.conf import settings
        build_sh_path = os.path.join(settings.BASE_DIR, 'build.sh')
        with open(build_sh_path, 'r', encoding='utf-8') as f:
            content = f.read()

        self.assertIn('python manage.py collectstatic --no-input', content)
        self.assertIn('python manage.py migrate', content)
        for forbidden in ('restore_local_backup', 'loaddata', 'flush', 'TRUNCATE', 'DROP TABLE', 'seed_data', '.delete('):
            self.assertNotIn(forbidden, content)

    def test_restore_local_backup_is_blocked_without_explicit_local_opt_in(self):
        from unittest.mock import patch
        import restore_local_backup

        # Blocked on default invocation (even when DATABASE_URL is unset locally)
        with patch.dict(os.environ, {'DATABASE_URL': '', 'RENDER': '', 'ALLOW_DESTRUCTIVE_LOCAL_RESTORE': ''}, clear=False):
            self.assertFalse(restore_local_backup.run([]))
        # Blocked whenever DATABASE_URL or RENDER is present, even with flags
        with patch.dict(os.environ, {
            'DATABASE_URL': 'postgres://user:pass@db.example.supabase.co:5432/postgres',
            'ALLOW_DESTRUCTIVE_LOCAL_RESTORE': 'YES_LOCAL_ONLY',
        }, clear=False):
            self.assertFalse(restore_local_backup.run(['--confirm-local-restore']))
        with patch.dict(os.environ, {
            'RENDER': 'true',
            'ALLOW_DESTRUCTIVE_LOCAL_RESTORE': 'YES_LOCAL_ONLY',
        }, clear=False):
            self.assertFalse(restore_local_backup.run(['--confirm-local-restore']))

        # Pre-existing records remain untouched
        self.assertEqual(Project.objects.filter(id=self.project.id).count(), 1)
        self.assertEqual(User.objects.filter(username='prod_safe_sm').count(), 1)

    def test_normal_deployment_commands_preserve_existing_records(self):
        from django.core.management import call_command
        call_command('check')
        call_command('migrate', verbosity=0)

        self.assertTrue(User.objects.filter(username='prod_safe_client', first_name='Alan').exists())
        self.assertTrue(User.objects.filter(username='prod_safe_sm').exists())
        self.assertTrue(Project.objects.filter(id=self.project.id).exists())
        self.assertTrue(ScrumAssignment.objects.filter(id=self.assignment.id, released_at__isnull=True).exists())
