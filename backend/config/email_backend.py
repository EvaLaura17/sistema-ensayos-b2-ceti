import json
import urllib.request
from django.conf import settings
from django.core.mail.backends.base import BaseEmailBackend
from django.core.mail.backends.smtp import EmailBackend as DjangoSMTPEmailBackend


class HybridEmailBackend(BaseEmailBackend):
    """
    Backend híbrido de correo para EssayCoach CETI:
    1. Si existe `GMAIL_WEBHOOK_URL` (puente HTTPS por puerto 443 hacia Google Apps Script),
       despacha los correos vía HTTPS evitando el bloqueo de puertos SMTP (25/465/587) en Render.
    2. Si no existe `GMAIL_WEBHOOK_URL`, utiliza el backend SMTP estándar de Django (ej. en entorno local).
    """

    def send_messages(self, email_messages):
        if not email_messages:
            return 0

        webhook_url = getattr(settings, "GMAIL_WEBHOOK_URL", "").strip()
        webhook_secret = getattr(settings, "GMAIL_WEBHOOK_SECRET", "").strip()

        if webhook_url:
            enviados = 0
            for msg in email_messages:
                destinatarios = list(msg.to or [])
                if not destinatarios:
                    continue
                payload = {
                    "token": webhook_secret,
                    "to": ",".join(destinatarios),
                    "subject": msg.subject or "",
                    "body": msg.body or "",
                    "sender_name": "EssayCoach • CETI",
                }
                data_bytes = json.dumps(payload).encode("utf-8")
                req = urllib.request.Request(
                    webhook_url,
                    data=data_bytes,
                    headers={"Content-Type": "application/json; charset=utf-8"},
                    method="POST",
                )
                try:
                    with urllib.request.urlopen(req, timeout=15) as resp:
                        resp_body = resp.read().decode("utf-8", errors="replace")
                        if resp.status in (200, 201):
                            enviados += 1
                        else:
                            if not self.fail_silently:
                                raise RuntimeError(f"Webhook HTTP {resp.status}: {resp_body}")
                except Exception as exc:
                    if not self.fail_silently:
                        raise exc
            return enviados

        # Fallback a SMTP estándar cuando no hay GMAIL_WEBHOOK_URL configurado
        smtp_backend = DjangoSMTPEmailBackend(fail_silently=self.fail_silently)
        return smtp_backend.send_messages(email_messages)
