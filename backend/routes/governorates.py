from flask import Blueprint, jsonify

from backend.services.project_service import project_service
from backend.utils.serializers import success, error

governorates_bp = Blueprint("governorates", __name__)


@governorates_bp.route("/api/governorates", methods=["GET"])
def list_governorates():
    try:
        data = project_service.list_governorates()
        return jsonify(success(data))
    except FileNotFoundError as e:
        return jsonify(error(str(e), 500)[0]), 500
    except Exception as e:  # pragma: no cover - defensive
        return jsonify(error(f"Failed to load governorates: {e}", 500)[0]), 500


@governorates_bp.route("/api/governorates/<name>", methods=["GET"])
def get_governorate(name):
    try:
        data = project_service.get_governorate(name)
        if data is None:
            body, status = error(f"Governorate '{name}' not found", 404)
            return jsonify(body), status
        return jsonify(success(data))
    except Exception as e:  # pragma: no cover - defensive
        return jsonify(error(f"Failed to load governorate: {e}", 500)[0]), 500


@governorates_bp.route("/api/dashboard", methods=["GET"])
def dashboard_stats():
    try:
        data = project_service.get_dashboard_stats()
        return jsonify(success(data))
    except Exception as e:  # pragma: no cover - defensive
        return jsonify(error(f"Failed to load dashboard stats: {e}", 500)[0]), 500
