from django.db import models
from django.contrib.auth.models import User
from django.core.validators import MinValueValidator, MaxValueValidator

class UserProfile(models.Model):
    ROLE_CHOICES = (
        ('client', 'Client'),
        ('freelancer', 'Freelancer'),
        ('scrum_master', 'Scrum Master'),
        ('admin', 'Admin'),
    )
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='client')
    phone = models.CharField(max_length=20, blank=True, default='')
    company_name = models.CharField(max_length=100, blank=True, default='')
    bio = models.TextField(blank=True, default='')
    avatar_url = models.TextField(blank=True, default='')
    verified = models.BooleanField(default=False)
    verification_status = models.CharField(max_length=30, default='Not Submitted')
    verification_rejection_reason = models.TextField(blank=True, default='')
    is_deactivated = models.BooleanField(default=False)
    deactivated_at = models.DateTimeField(null=True, blank=True)
    deactivation_until = models.DateTimeField(null=True, blank=True)
    deactivation_period = models.CharField(max_length=50, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.user.username} ({self.role})"

class FreelancerProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='freelancer_profile')
    title = models.CharField(max_length=100, blank=True, default='')
    headline = models.CharField(max_length=200, blank=True, default='')
    location = models.CharField(max_length=150, blank=True, default='')
    hourly_rate = models.DecimalField(max_digits=8, decimal_places=2, default=0.00, validators=[MinValueValidator(0.0)])
    availability_status = models.CharField(max_length=50, blank=True, default='Available for Work')
    available_hours = models.CharField(max_length=50, blank=True, default='40 hrs/week')
    years_experience = models.CharField(max_length=20, blank=True, default='0')
    rating = models.FloatField(default=0.0, validators=[MinValueValidator(0.0), MaxValueValidator(5.0)])
    total_earnings = models.DecimalField(max_digits=12, decimal_places=2, default=0.00, validators=[MinValueValidator(0.0)])
    verified = models.BooleanField(default=False)
    verification_status = models.CharField(max_length=30, default='Not Submitted')
    verification_rejection_reason = models.TextField(blank=True, default='')
    skills_list = models.TextField(blank=True, default='')
    avatar_url = models.TextField(blank=True, default='')
    resume_name = models.CharField(max_length=255, blank=True, default='')
    resume_url = models.TextField(blank=True, default='')
    resume_size = models.CharField(max_length=50, blank=True, default='')

    def __str__(self):
        return f"Freelancer: {self.user.username}"

class SkillCategory(models.Model):
    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True, default='')

    class Meta:
        verbose_name_plural = "Skill Categories"

    def __str__(self):
        return self.name

class Skill(models.Model):
    name = models.CharField(max_length=100, unique=True)
    category = models.ForeignKey(SkillCategory, on_delete=models.CASCADE, related_name='skills')

    def __str__(self):
        return f"{self.name} ({self.category.name})"

class Project(models.Model):
    STATUS_CHOICES = (
        ('Open', 'Open for Bids'),
        ('In Progress', 'In Progress'),
        ('Completed', 'Completed'),
        ('Cancelled', 'Cancelled'),
        ('Closed', 'Closed'),
    )
    APPROVAL_STATUS_CHOICES = (
        ('Pending Review', 'Pending Review'),
        ('Approved', 'Approved'),
        ('Rejected', 'Rejected'),
    )
    client = models.ForeignKey(User, on_delete=models.CASCADE, related_name='projects')
    title = models.CharField(max_length=200)
    category = models.ForeignKey(SkillCategory, on_delete=models.SET_NULL, null=True, blank=True)
    budget = models.CharField(max_length=50, default='₹5,000')
    duration = models.CharField(max_length=50, default='3 Weeks')
    skills_required = models.CharField(max_length=200, default='React, Python')
    description = models.TextField()
    abstract = models.TextField(blank=True, default='', help_text="Executive abstract or technical implementation spec for freelancers")
    attached_file_name = models.CharField(max_length=255, blank=True, default='')
    attached_file_url = models.TextField(blank=True, default='')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Open')
    approval_status = models.CharField(max_length=30, choices=APPROVAL_STATUS_CHOICES, default='Approved')
    rejection_reason = models.TextField(blank=True, default='')
    milestones_json = models.TextField(blank=True, default='[]')
    created_at = models.DateTimeField(auto_now_add=True)

    def get_progress_percentage(self):
        if self.status == 'Completed':
            return 100
        contract = self.contract_set.filter(status__in=['Active', 'Completed']).first()
        if not contract:
            from .models import Contract
            contract = Contract.objects.filter(project_name__iexact=self.title).exclude(status__in=['Cancelled', 'Archived', 'Terminated']).first()
        
        if contract and contract.milestones.exists():
            cms = list(contract.milestones.all())
            if cms:
                paid_count = sum(1 for cm in cms if (cm.status or '').strip().lower() in ('paid', 'approved', 'completed'))
                if paid_count == len(cms):
                    return 100
                import re
                total_amt = 0.0
                paid_amt = 0.0
                for cm in cms:
                    digits = re.sub(r'[^0-9.]', '', str(cm.amount or '0'))
                    val = float(digits) if digits else 0.0
                    total_amt += val
                    if (cm.status or '').strip().lower() in ('paid', 'approved', 'completed'):
                        paid_amt += val
                if total_amt > 0:
                    return int(round((paid_amt / total_amt) * 100))
                return int(round((paid_count / len(cms)) * 100))

        tasks = self.sprint_tasks.all()
        if not tasks.exists():
            return 0
        statuses = [t.status for t in tasks]
        total = len(statuses)
        if total == 0:
            return 0
        sum_pct = 0
        for s in statuses:
            s_clean = (s or '').lower().strip()
            if s_clean in ('done', 'completed', 'approved'):
                sum_pct += 100
            elif s_clean in ('under review', 'in review', 'review'):
                sum_pct += 60
            elif s_clean in ('in progress', 'doing'):
                sum_pct += 30
            else:
                sum_pct += 0  # To Do
        return int(round(sum_pct / total))

    def __str__(self):
        return f"{self.title} ({self.status})"

class SprintTask(models.Model):
    STAGE_CHOICES = (
        ('To Do', 'To Do (0%)'),
        ('In Progress', 'In Progress (30%)'),
        ('Under Review', 'Under Review (60%)'),
        ('Done', 'Done (100%)'),
    )
    title = models.CharField(max_length=250)
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='sprint_tasks', null=True, blank=True)
    assignee = models.ForeignKey(User, on_delete=models.CASCADE, related_name='assigned_sprint_tasks', null=True, blank=True)
    status = models.CharField(max_length=30, choices=STAGE_CHOICES, default='To Do')
    budget = models.CharField(max_length=50, default='₹2,500')
    milestone = models.ForeignKey('ContractMilestone', on_delete=models.SET_NULL, null=True, blank=True, related_name='sprint_tasks')
    milestone_number = models.IntegerField(default=1)
    is_locked = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def get_progress_percentage(self):
        if self.status == 'Done': return 100
        if self.status == 'Under Review': return 60
        if self.status == 'In Progress': return 30
        return 0

    def __str__(self):
        return f"Sprint Task: {self.title} [{self.status}]"

class Proposal(models.Model):
    STATUS_CHOICES = (
        ('Pending', 'Pending Review'),
        ('Accepted', 'Accepted'),
        ('Rejected', 'Rejected'),
    )
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='proposals')
    freelancer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='proposals')
    bid_amount = models.CharField(max_length=50, default='₹5,000')
    delivery_time = models.CharField(max_length=50, default='2 Weeks')
    cover_letter = models.TextField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Pending')
    milestones_json = models.TextField(blank=True, default='[]')
    submitted_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Proposal for {self.project.title} by {self.freelancer.username}"

class Contract(models.Model):
    STATUS_CHOICES = (
        ('Active', 'Active'),
        ('Pending', 'Pending'),
        ('Completed', 'Completed'),
        ('Cancelled', 'Cancelled'),
        ('Archived', 'Archived'),
        ('Terminated', 'Terminated'),
    )
    contract_id = models.CharField(max_length=50, unique=True, blank=True, default='')
    project = models.ForeignKey(Project, on_delete=models.SET_NULL, null=True, blank=True)
    proposal = models.ForeignKey(Proposal, on_delete=models.SET_NULL, null=True, blank=True)
    proposal_id_str = models.CharField(max_length=50, blank=True, default='')
    client = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='contracts_as_client')
    client_id_str = models.CharField(max_length=50, blank=True, default='')
    client_name = models.CharField(max_length=150, blank=True, default='')
    freelancer = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='contracts_as_freelancer')
    freelancer_id_str = models.CharField(max_length=50, blank=True, default='')
    freelancer_name = models.CharField(max_length=150, blank=True, default='')
    project_name = models.CharField(max_length=200, blank=True, default='')
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='Active')
    start_date = models.CharField(max_length=100, blank=True, default='')
    end_date = models.CharField(max_length=100, blank=True, default='')
    agreed_amount = models.CharField(max_length=50, default='₹5,000')
    hourly_rate = models.CharField(max_length=50, blank=True, default='₹75/hr')
    payment_type = models.CharField(max_length=50, default='Fixed Price')
    escrow_balance = models.CharField(max_length=50, default='₹5,000')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Contract [{self.contract_id}] - {self.project_name} ({self.status})"

class ContractMilestone(models.Model):
    contract = models.ForeignKey(Contract, on_delete=models.CASCADE, related_name='milestones')
    milestone_number = models.IntegerField(default=1)
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, default='')
    amount = models.CharField(max_length=50, default='₹2,500')
    due_date = models.CharField(max_length=100, blank=True, default='')
    status = models.CharField(max_length=50, default='Pending')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Milestone #{self.milestone_number}: {self.title} ({self.amount})"

class Payment(models.Model):
    TYPE_CHOICES = (
        ('Escrow Lock', 'Escrow Lock'),
        ('Milestone Release', 'Milestone Release'),
        ('Refund', 'Refund'),
    )
    contract = models.ForeignKey(Contract, on_delete=models.CASCADE, related_name='payments')
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    milestone_title = models.CharField(max_length=200, default='Milestone Deliverable')
    payment_type = models.CharField(max_length=30, choices=TYPE_CHOICES, default='Milestone Release')
    timestamp = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Payment ₹{self.amount} for {self.milestone_title}"

class Review(models.Model):
    contract = models.ForeignKey(Contract, on_delete=models.CASCADE, null=True, blank=True)
    reviewer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='reviews_written')
    reviewee = models.ForeignKey(User, on_delete=models.CASCADE, related_name='reviews_received')
    project_title = models.CharField(max_length=200, blank=True, default='')
    rating = models.IntegerField(default=5)
    communication_rating = models.IntegerField(default=5)
    code_quality_rating = models.IntegerField(default=5)
    deadline_adherence_rating = models.IntegerField(default=5)
    comment = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('reviewer', 'reviewee', 'project_title')

    def __str__(self):
        return f"Review ({self.rating}★) by {self.reviewer.username} -> {self.reviewee.username}"

class Message(models.Model):
    sender = models.ForeignKey(User, on_delete=models.CASCADE, related_name='sent_messages')
    receiver = models.ForeignKey(User, on_delete=models.CASCADE, related_name='received_messages')
    project = models.ForeignKey('Project', on_delete=models.CASCADE, null=True, blank=True, related_name='messages')
    content = models.TextField()
    timestamp = models.DateTimeField(auto_now_add=True)
    is_read = models.BooleanField(default=False)

    def __str__(self):
        return f"From {self.sender.username} to {self.receiver.username}"

class ContactMessage(models.Model):
    name = models.CharField(max_length=100)
    email = models.EmailField()
    subject = models.CharField(max_length=200)
    message = models.TextField()
    recipient_email = models.EmailField(default='kkabhilash30@gmail.com')
    submitted_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Contact Msg from {self.name} ({self.email}) -> {self.recipient_email}"

class Notification(models.Model):
    TYPE_CHOICES = (
        ('proposal', 'Proposal Event'),
        ('hired', 'Hiring Event'),
        ('milestone', 'Milestone Event'),
        ('payment', 'Payment & Escrow Event'),
        ('project', 'Project Event'),
        ('task', 'Task & Sprint Event'),
        ('meeting', 'Meeting Event'),
        ('message', 'Message Event'),
        ('contract', 'Contract Event'),
        ('general', 'General Notification'),
    )
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notifications')
    notification_type = models.CharField(max_length=30, choices=TYPE_CHOICES, default='general')
    title = models.CharField(max_length=200)
    message = models.TextField()
    project_id = models.CharField(max_length=100, blank=True, default='')
    project_name = models.CharField(max_length=200, blank=True, default='')
    related_user_id = models.CharField(max_length=100, blank=True, default='')
    related_user_name = models.CharField(max_length=200, blank=True, default='')
    source_id = models.CharField(max_length=100, blank=True, default='')
    event_key = models.CharField(max_length=255, blank=True, default='', db_index=True)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"[{self.notification_type}] {self.title} for {self.user.username}"

class SavedFreelancer(models.Model):
    client = models.ForeignKey(User, on_delete=models.CASCADE, related_name='saved_freelancers')
    freelancer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='saved_by_clients')
    saved_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('client', 'freelancer')

    def __str__(self):
        return f"{self.client.username} saved {self.freelancer.username}"

class FreelancerPortfolio(models.Model):
    freelancer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='portfolio_projects')
    title = models.CharField(max_length=200)
    description = models.TextField()
    skills = models.CharField(max_length=200, blank=True, default='')
    project_url = models.CharField(max_length=255, blank=True, default='')
    github_url = models.CharField(max_length=255, blank=True, default='')
    image_url = models.TextField(blank=True, default='')
    completion_info = models.CharField(max_length=100, blank=True, default='Completed')
    status = models.CharField(max_length=50, default='Completed')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.title} ({self.freelancer.username})"

class FreelancerExperience(models.Model):
    freelancer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='work_experiences')
    role = models.CharField(max_length=200)
    organization = models.CharField(max_length=200)
    start_date = models.CharField(max_length=50, blank=True, default='')
    end_date = models.CharField(max_length=50, blank=True, default='')
    currently_working = models.BooleanField(default=False)
    description = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.role} at {self.organization} ({self.freelancer.username})"

class FreelancerEducation(models.Model):
    freelancer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='educations')
    degree = models.CharField(max_length=200)
    institution = models.CharField(max_length=200)
    field_of_study = models.CharField(max_length=200, blank=True, default='')
    start_year = models.CharField(max_length=50, blank=True, default='')
    end_year = models.CharField(max_length=50, blank=True, default='')
    description = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.degree} from {self.institution} ({self.freelancer.username})"

class FreelancerCertification(models.Model):
    freelancer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='certifications')
    name = models.CharField(max_length=200)
    organization = models.CharField(max_length=200)
    issue_date = models.CharField(max_length=50, blank=True, default='')
    expiry_date = models.CharField(max_length=50, blank=True, default='')
    credential_id = models.CharField(max_length=100, blank=True, default='')
    credential_url = models.CharField(max_length=255, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} - {self.organization} ({self.freelancer.username})"

class FreelancerWithdrawal(models.Model):
    STATUS_CHOICES = (
        ('Pending', 'Pending'),
        ('Processing', 'Processing'),
        ('Completed', 'Completed'),
        ('Failed', 'Failed'),
    )
    freelancer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='withdrawals')
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    bank_account = models.CharField(max_length=100, default='HDFC Bank **** 4578')
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='Completed')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Withdrawal ₹{self.amount} ({self.status}) by {self.freelancer.username}"

class FreelancerIdentityVerification(models.Model):
    DOCUMENT_TYPES = (
        ('Aadhaar Card', 'Aadhaar Card'),
        ('PAN Card', 'PAN Card'),
        ('Passport', 'Passport'),
        ('Driving Licence', 'Driving Licence'),
        ('Voter ID', 'Voter ID'),
    )
    STATUS_CHOICES = (
        ('NOT_SUBMITTED', 'Not Submitted'),
        ('PENDING', 'Pending'),
        ('APPROVED', 'Approved'),
        ('REJECTED', 'Rejected'),
    )

    freelancer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='identity_verifications')
    document_type = models.CharField(max_length=50, choices=DOCUMENT_TYPES)
    document_number = models.CharField(max_length=100)
    document_file = models.FileField(upload_to='kyc_documents/', blank=True, null=True)
    document_file_url = models.TextField(blank=True, default='')
    document_file_name = models.CharField(max_length=255, blank=True, default='')
    document_file_size = models.CharField(max_length=50, blank=True, default='')
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='PENDING')
    rejection_reason = models.TextField(blank=True, default='')
    submitted_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    reviewed_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='reviewed_kyc_verifications')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-submitted_at']

    def __str__(self):
        return f"KYC Submission ({self.document_type}) - {self.freelancer.username} [{self.status}]"


class ProjectDocumentVerification(models.Model):
    DOCUMENT_TYPES = (
        ('Project Requirement Spec', 'Project Requirement Spec'),
        ('Technical Architecture Abstract', 'Technical Architecture Abstract'),
        ('Design Specs & Wireframes', 'Design Specs & Wireframes'),
        ('Project Scope Document', 'Project Scope Document'),
    )
    STATUS_CHOICES = (
        ('PENDING', 'Pending'),
        ('APPROVED', 'Approved'),
        ('REJECTED', 'Rejected'),
    )

    project = models.ForeignKey('Project', on_delete=models.CASCADE, related_name='document_verifications')
    client = models.ForeignKey(User, on_delete=models.CASCADE, related_name='project_document_verifications')
    document_name = models.CharField(max_length=255)
    document_file = models.FileField(upload_to='project_documents/', blank=True, null=True)
    document_file_url = models.TextField(blank=True, default='')
    document_file_size = models.CharField(max_length=50, blank=True, default='')
    document_type = models.CharField(max_length=100, choices=DOCUMENT_TYPES, default='Project Requirement Spec')
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='PENDING')
    rejection_reason = models.TextField(blank=True, default='')
    submitted_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    reviewed_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='reviewed_project_documents')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-submitted_at']

    def __str__(self):
        return f"Project Doc ({self.document_name}) - {self.project.title} [{self.status}]"


class ScrumAssignment(models.Model):
    """
    Phase 2 - Stage 2: Tracks Admin assignments of Scrum Masters to approved Projects.
    Maintains full assignment history while enforcing at most one active assignment per project.
    """
    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name='scrum_assignments',
    )
    scrum_master = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='scrum_assignments',
    )
    assigned_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_scrum_projects',
    )
    assigned_at = models.DateTimeField(auto_now_add=True)
    released_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-assigned_at']
        constraints = [
            models.UniqueConstraint(
                fields=['project'],
                condition=models.Q(released_at__isnull=True),
                name='unique_active_scrum_assignment_per_project',
            ),
        ]

    @property
    def is_active(self):
        return self.released_at is None

    def __str__(self):
        state = 'Active' if self.is_active else 'Released'
        return f"{self.project.title} -> {self.scrum_master.username} [{state}]"


class Sprint(models.Model):
    """
    Phase 2 - Stage 4: Sprint owned by an approved, Scrum-Master-assigned Project.
    Preserves historical sprint records across Planned, Active, Completed, and Cancelled states.
    """
    STATUS_CHOICES = (
        ('Planned', 'Planned'),
        ('Active', 'Active'),
        ('Completed', 'Completed'),
        ('Cancelled', 'Cancelled'),
    )
    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name='sprints',
    )
    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='created_sprints',
    )
    name = models.CharField(max_length=200)
    objective = models.TextField(blank=True, default='')
    start_date = models.DateField()
    end_date = models.DateField()
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='Planned')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-start_date', '-created_at']

    def __str__(self):
        return f"Sprint '{self.name}' ({self.status}) - {self.project.title}"


class ScrumTask(models.Model):
    """
    Phase 2 - Stage 4: Scrum coordination task belonging to a Sprint and Project.
    Kept logically separate from Phase 1 SprintTask (contract milestone deliverables)
    so task completion never alters milestone approvals or triggers payment releases.
    """
    STATUS_CHOICES = (
        ('To Do', 'To Do'),
        ('In Progress', 'In Progress'),
        ('Under Review', 'Under Review'),
        ('Blocked', 'Blocked'),
        ('Done', 'Done'),
    )
    PRIORITY_CHOICES = (
        ('Low', 'Low'),
        ('Medium', 'Medium'),
        ('High', 'High'),
        ('Critical', 'Critical'),
    )

    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name='scrum_tasks',
    )
    sprint = models.ForeignKey(
        Sprint,
        on_delete=models.CASCADE,
        related_name='tasks',
    )
    assigned_freelancer = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='scrum_tasks',
    )
    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='created_scrum_tasks',
    )
    title = models.CharField(max_length=250)
    description = models.TextField(blank=True, default='')
    priority = models.CharField(max_length=20, choices=PRIORITY_CHOICES, default='Medium')
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='To Do')
    start_date = models.DateField(null=True, blank=True)
    due_date = models.DateField(null=True, blank=True)
    blocker_description = models.TextField(blank=True, default='')
    overdue_notified_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def get_progress_percentage(self):
        return {
            'Done': 100,
            'Under Review': 60,
            'In Progress': 30,
            'Blocked': 25,
            'To Do': 0,
        }.get(self.status, 0)

    def __str__(self):
        return f"[{self.sprint.name}] {self.title} ({self.status})"


class ScrumTaskUpdate(models.Model):
    """Progress updates and comments on ScrumTask records."""
    task = models.ForeignKey(
        ScrumTask,
        on_delete=models.CASCADE,
        related_name='updates',
    )
    author = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='scrum_task_updates',
    )
    comment = models.TextField()
    status_at_update = models.CharField(max_length=30, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f"Update on {self.task.title} by {self.author.username}"


class Meeting(models.Model):
    """
    Phase 2 - Stage 5: Project-scoped Meeting scheduled by an assigned Scrum Master.
    Stores Jitsi room identifier and full schedule metadata.
    """
    MEETING_TYPES = (
        ('Daily Scrum', 'Daily Scrum'),
        ('Sprint Planning', 'Sprint Planning'),
        ('Sprint Review', 'Sprint Review'),
        ('Sprint Retrospective', 'Sprint Retrospective'),
        ('Project Discussion', 'Project Discussion'),
        ('Other', 'Other'),
    )
    STATUS_CHOICES = (
        ('Scheduled', 'Scheduled'),
        ('Ongoing', 'Ongoing'),
        ('Completed', 'Completed'),
        ('Cancelled', 'Cancelled'),
    )

    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name='meetings',
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, default='')
    agenda = models.TextField(blank=True, default='')
    meeting_type = models.CharField(max_length=40, choices=MEETING_TYPES, default='Daily Scrum')
    meeting_date = models.DateField()
    start_time = models.TimeField()
    end_time = models.TimeField(null=True, blank=True)
    actual_start_time = models.DateTimeField(null=True, blank=True)
    actual_end_time = models.DateTimeField(null=True, blank=True)
    actual_duration_minutes = models.PositiveIntegerField(null=True, blank=True)
    reminder_15m_sent_at = models.DateTimeField(null=True, blank=True)
    reminder_start_sent_at = models.DateTimeField(null=True, blank=True)
    timezone_name = models.CharField(max_length=64, default='Asia/Kolkata')
    room_name = models.CharField(max_length=150, unique=True)
    invited_participants = models.ManyToManyField(
        User,
        blank=True,
        related_name='invited_meetings',
    )
    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='created_meetings',
    )
    ended_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='ended_meetings',
    )
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='Scheduled')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-meeting_date', '-start_time', '-created_at']

    def __str__(self):
        return f"Meeting '{self.title}' ({self.meeting_type} • {self.status}) - {self.project.title}"


class MeetingAttendance(models.Model):
    """Phase 2 - Stage 5: Tracks server-verified participant join/leave attendance per Meeting."""
    ATTENDANCE_STATUS_CHOICES = (
        ('Invited', 'Invited'),
        ('Joined', 'Joined'),
        ('Present', 'Present'),
        ('Left', 'Left'),
        ('Absent', 'Absent'),
    )

    meeting = models.ForeignKey(
        Meeting,
        on_delete=models.CASCADE,
        related_name='attendance_records',
    )
    participant = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='meeting_attendance',
    )
    joined_at = models.DateTimeField(null=True, blank=True)
    left_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=ATTENDANCE_STATUS_CHOICES, default='Invited')
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('meeting', 'participant')
        ordering = ['participant__first_name', 'participant__username']

    def __str__(self):
        return f"{self.participant.username} @ {self.meeting.title} [{self.status}]"


class MeetingMinute(models.Model):
    """Phase 2 - Stage 5: Manual Scrum Master meeting summary, discussion points, and decisions."""
    meeting = models.OneToOneField(
        Meeting,
        on_delete=models.CASCADE,
        related_name='minutes',
    )
    summary = models.TextField(blank=True, default='')
    discussion_points = models.TextField(blank=True, default='')
    decisions_made = models.TextField(blank=True, default='')
    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='authored_meeting_minutes',
    )
    updated_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='updated_meeting_minutes',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Minutes for {self.meeting.title}"


class MeetingActionItem(models.Model):
    """Phase 2 - Stage 5: Follow-up action items linked to a Meeting, Project, and optional ScrumTask."""
    STATUS_CHOICES = (
        ('Open', 'Open'),
        ('In Progress', 'In Progress'),
        ('Completed', 'Completed'),
        ('Blocked', 'Blocked'),
    )

    meeting = models.ForeignKey(
        Meeting,
        on_delete=models.CASCADE,
        related_name='action_items',
    )
    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name='meeting_action_items',
    )
    scrum_task = models.ForeignKey(
        ScrumTask,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='meeting_action_items',
    )
    title = models.CharField(max_length=250)
    description = models.TextField(blank=True, default='')
    responsible_person = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='meeting_action_items',
    )
    deadline = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='Open')
    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='created_action_items',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['deadline', '-created_at']

    def __str__(self):
        return f"Action Item: {self.title} [{self.status}]"





