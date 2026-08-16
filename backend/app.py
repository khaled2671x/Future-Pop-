"""
Flask entrypoint for the Future-Pop web application.

This file wires together the API blueprints. It contains NO business
logic of its own — all population/density/growth/prediction/service
numbers come from the original project via backend/services/project_service.py.

Run with:
    python backend/app.py
(from the web_app/ directory), or:
    python -m backend.app
"""

import os
import sys

# Allow `python backend/app.py` to work by putting the web_app/ root
# (the parent of this backend/ folder) on sys.path, so `import backend...`
# resolves whether this file is run directly or as a module.
_WEB_APP_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _WEB_APP_ROOT not in sys.path:
    sys.path.insert(0, _WEB_APP_ROOT)

from flask import Flask, jsonify, render_template, request

from backend.routes.governorates import governorates_bp
from backend.routes.predictions import predictions_bp
from backend.routes.services import services_bp
from backend.routes.pages import pages_bp
from backend.utils.serializers import error

# The frontend (templates + static assets) lives in web_app/frontend/, a
# sibling of web_app/backend/ — NOT inside the read-only original_project/.
_FRONTEND_DIR = os.path.join(_WEB_APP_ROOT, "frontend")
_TEMPLATE_DIR = os.path.join(_FRONTEND_DIR, "templates")
_STATIC_DIR = os.path.join(_FRONTEND_DIR, "static")


def create_app():
    app = Flask(
        __name__,
        template_folder=_TEMPLATE_DIR,
        static_folder=_STATIC_DIR,
        static_url_path="/static",
    )

    # The frontend is now served by this same Flask app (same origin as the
    # API), so no CORS layer is required anymore.

    # Frontend page routes (server-rendered templates) — Dashboard,
    # Governorates, Governorate detail, Predictions, Services.
    app.register_blueprint(pages_bp)

    # JSON REST API — all under /api/...
    app.register_blueprint(governorates_bp)
    app.register_blueprint(predictions_bp)
    app.register_blueprint(services_bp)

    @app.route("/api/health", methods=["GET"])
    def health():
        return jsonify({"success": True, "data": {"status": "ok"}})

    @app.errorhandler(404)
    def not_found(_e):
        if request.path.startswith("/api/"):
            body, status = error("Resource not found", 404)
            return jsonify(body), status
        return render_template("404.html", active_page=None), 404

    @app.errorhandler(500)
    def server_error(_e):
        if request.path.startswith("/api/"):
            body, status = error("Internal server error", 500)
            return jsonify(body), status
        return render_template("404.html", active_page=None), 500

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
