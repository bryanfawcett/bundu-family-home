"""
Health check endpoint for Vercel Python runtime.
GET /api/health → returns runtime status.
"""

from http.server import BaseHTTPRequestHandler
import json
from datetime import datetime, timezone


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        body = json.dumps(
            {
                "status": "ok",
                "runtime": "python",
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
        )
        self.wfile.write(body.encode())
