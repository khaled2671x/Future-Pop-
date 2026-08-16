from flask import Blueprint, jsonify

from backend.services.project_service import project_service
from backend.utils.serializers import success, error

predictions_bp = Blueprint("predictions", __name__)


@predictions_bp.route("/api/predictions/<name>", methods=["GET"])
def get_predictions(name):
    try:
        data = project_service.get_predictions(name)
        if data is None:
            body, status = error(f"Governorate '{name}' not found", 404)
            return jsonify(body), status
        return jsonify(success(data))
    except Exception as e:  # pragma: no cover - defensive
        return jsonify(error(f"Failed to load predictions: {e}", 500)[0]), 500
