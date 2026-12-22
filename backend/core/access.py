"""
Optional access key.

If LEADTRAWL_ACCESS_KEY is set, every /api request (except health and the auth probe)
must carry it — as an `X-Access-Key` header, or a `key` query parameter for plain
links such as the ZIP download. If it is not set, the API is open (fine for local use).
"""

import hmac
import os
from typing import Optional

# Reachable without a key: liveness probe and the endpoint the UI uses to learn
# whether a key is needed.
OPEN_PATHS = {"/api/health", "/api/auth/status"}


def required() -> bool:
    return bool(os.getenv("LEADTRAWL_ACCESS_KEY"))


def is_valid(candidate: Optional[str]) -> bool:
    expected = os.getenv("LEADTRAWL_ACCESS_KEY", "")
    if not expected:
        return True
    return bool(candidate) and hmac.compare_digest(candidate.encode(), expected.encode())
