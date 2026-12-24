from django.contrib.auth.models import User
from rest_framework import status
from rest_framework.test import APITestCase
from .models import UserProfile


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
