from django.contrib.auth.models import User
from django.db import IntegrityError
from rest_framework import status
from rest_framework.test import APITestCase
from .models import UserProfile, Project, SkillCategory, ScrumAssignment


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
