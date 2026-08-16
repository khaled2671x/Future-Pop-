from flask import Blueprint, jsonify

from backend.services.project_service import project_service
from backend.utils.serializers import success, error

services_bp = Blueprint("services", __name__)


@services_bp.route("/api/services/<name>", methods=["GET"])
def get_services(name):
    try:
        data = project_service.get_services(name)
        if data is None:
            body, status = error(f"Governorate '{name}' not found", 404)
            return jsonify(body), status
        return jsonify(success(data))
    except Exception as e:  # pragma: no cover - defensive
        return jsonify(error(f"Failed to load services: {e}", 500)[0]), 500
