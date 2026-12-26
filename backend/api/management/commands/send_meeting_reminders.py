from django.core.management.base import BaseCommand
from api.views import process_due_meeting_reminders


class Command(BaseCommand):
    help = (
        "Idempotently send 15-minute upcoming and scheduled start-time notifications "
        "for Scheduled project meetings."
    )

    def handle(self, *args, **options):
        summary = process_due_meeting_reminders()
        self.stdout.write(
            self.style.SUCCESS(
                "Processed meeting reminders: "
                f"checked={summary['checked']}, "
                f"reminders_15m={summary['reminders_15m_sent']}, "
                f"reminders_start={summary['reminders_start_sent']}, "
                f"notifications_created={summary['notifications_created']}"
            )
        )
