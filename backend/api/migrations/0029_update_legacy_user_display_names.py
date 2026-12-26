from django.conf import settings
from django.db import migrations


def update_legacy_user_display_names(apps, schema_editor):
    app_label, model_name = settings.AUTH_USER_MODEL.split('.')
    UserModel = apps.get_model(app_label, model_name)
    Contract = apps.get_model('api', 'Contract')

    UserModel.objects.filter(username__iexact='abhilashkk123@gmail.com').update(
        first_name='Abhilash',
        last_name='K K',
    )
    UserModel.objects.filter(username__iexact='james123@gmail.com').update(
        first_name='James',
        last_name='',
    )

    Contract.objects.filter(client_id_str__iexact='abhilashkk123@gmail.com').update(
        client_name='Abhilash K K',
    )
    Contract.objects.filter(freelancer_id_str__iexact='james123@gmail.com').update(
        freelancer_name='James',
    )


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0028_meeting_meetingactionitem_meetingminute_and_more'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.RunPython(update_legacy_user_display_names, migrations.RunPython.noop),
    ]
