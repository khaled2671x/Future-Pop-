"""
pages.py
--------
Serves the frontend HTML pages (server-rendered Jinja templates) so the
whole application — frontend and API — runs from a single Flask process.

This blueprint contains NO business logic and does not talk to the
original project directly. Templates fetch their data client-side from
the JSON endpoints under /api/... (see backend/routes/governorates.py,
predictions.py, services.py). The one exception is the governorate detail
page, where the URL slug/name is passed into the template so the page's
JavaScript knows which governorate to request from the API.
"""

from flask import Blueprint, render_template

pages_bp = Blueprint("pages", __name__)


@pages_bp.route("/")
def dashboard():
    return render_template("index.html", active_page="dashboard")


@pages_bp.route("/governorates")
def governorates():
    return render_template("governorates.html", active_page="governorates")


@pages_bp.route("/governorates/<name>")
def governorate_detail(name):
    return render_template(
        "governorate.html",
        active_page="governorates",
        slug=name,
        gov_name=name.replace("-", " ").title(),
    )


@pages_bp.route("/predictions")
def predictions():
    return render_template("predictions.html", active_page="predictions")


@pages_bp.route("/services")
def services():
    return render_template("services.html", active_page="services")
