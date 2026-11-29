"""Logging setup with privacy filtering.

Uvicorn's access log would otherwise record full URLs (e.g. `/search?q=<what the user asked>`)
and client IP addresses for every request. DeenPath's privacy policy promises neither is kept,
so the access log keeps only method, path (without query string) and status.
"""

import logging


class PrivacyAccessLogFilter(logging.Filter):
    """Rewrites uvicorn access records: client address -> "-", query string removed from the path."""

    def filter(self, record: logging.LogRecord) -> bool:
        args = record.args
        # uvicorn.access args: (client_addr, method, full_path, http_version, status_code)
        if isinstance(args, tuple) and len(args) == 5:
            _client, method, full_path, http_version, status = args
            record.args = ("-", method, str(full_path).split("?", 1)[0], http_version, status)
        return True


def configure_logging() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    access = logging.getLogger("uvicorn.access")
    if not any(isinstance(f, PrivacyAccessLogFilter) for f in access.filters):
        access.addFilter(PrivacyAccessLogFilter())
    # httpx logs every outbound request URL at INFO; UmmahAPI URLs contain search keywords.
    logging.getLogger("httpx").setLevel(logging.WARNING)
