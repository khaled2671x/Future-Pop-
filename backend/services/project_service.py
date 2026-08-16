"""
project_service.py
-------------------
Wrapper / adapter layer around the ORIGINAL, UNMODIFIED Python project
(located at web_app/original_project/Future-Pop-2.0).

This file does NOT reimplement any business logic. It only:
  1. Adds the original project's folder to sys.path so its bare
     `from Governorate import Governorate` style imports keep working
     exactly as they do in the original project.
  2. Imports the original classes (Governorate, Urban, Rural, Mixed, Border).
  3. Reads the same Unified_Form_Formatted.xlsx file the original
     Create.py script reads.
  4. Instantiates the original classes and calls their existing methods
     (Calc_Pop_Density, Calc_Pop_Growth_Rate, Calc_Growth_Rate_Drop,
     Calc_Pred_Growth_Rate, Calc_Pred_Pop_Count, Service_Ratio,
     Calc_Density_Classification, Calc_Growth_Rate_Classification,
     Calc_Risk_Analysis, Future_Service) in the same order the original
     Create.py script does.
  5. Converts the resulting objects into plain dictionaries so Flask can
     serialize them to JSON.

All numbers shown by the web app (population, density, growth rate,
predictions, services) come directly from these original classes/methods.
Nothing is invented or recalculated here.
"""

import os
import sys
import threading

import pandas as pd

# ---------------------------------------------------------------------------
# Make the original project importable WITHOUT modifying it.
# The original files use bare imports (e.g. `from Governorate import
# Governorate`), which only work if the original project's own folder is on
# sys.path. We add it here, from the outside, instead of touching the
# original files or turning them into a package.
# ---------------------------------------------------------------------------
_THIS_DIR = os.path.dirname(os.path.abspath(__file__))
ORIGINAL_PROJECT_DIR = os.path.abspath(
    os.path.join(_THIS_DIR, "..", "..", "original_project", "Future-Pop-2.0")
)

if ORIGINAL_PROJECT_DIR not in sys.path:
    sys.path.insert(0, ORIGINAL_PROJECT_DIR)

# Import the ORIGINAL, unmodified classes.
from Governorate import Governorate  # noqa: E402
from Urban import Urban  # noqa: E402
from Rural import Rural  # noqa: E402
from Mixed import Mixed  # noqa: E402
from Border import Border  # noqa: E402

EXCEL_PATH = os.path.join(ORIGINAL_PROJECT_DIR, "Unified_Form_Formatted.xlsx")

YEARS = [2018, 2020, 2022, 2024, 2026]
PRED_YEARS = [2028, 2030, 2032]

TYPE_MAP = {
    "Urban": Urban,
    "Rural": Rural,
    "Mixed": Mixed,
    "Border": Border,
}


def _slugify(name: str) -> str:
    return str(name).strip().lower().replace(" ", "-")


class ProjectService:
    """
    Loads the original project's data once, builds the original class
    instances, runs their existing calculation methods, and exposes the
    results as JSON-friendly dictionaries.
    """

    def __init__(self):
        self._lock = threading.Lock()
        self._loaded = False
        self._governorates = []  # list of original class instances, in file order
        self._by_slug = {}       # slug -> original class instance

    # ------------------------------------------------------------------
    # Loading / building objects using ONLY the original project's code
    # ------------------------------------------------------------------
    def _load(self):
        if self._loaded:
            return
        with self._lock:
            if self._loaded:
                return

            if not os.path.exists(EXCEL_PATH):
                raise FileNotFoundError(
                    f"Original data file not found at: {EXCEL_PATH}"
                )

            data = pd.read_excel(EXCEL_PATH)

            governorates = []
            for _, row in data.iterrows():
                name = row["Governorate"]
                capital = row["Capital"]
                gov_type = str(row["Type"]).strip()
                pop2018 = row[2018]
                pop2020 = row[2020]
                pop2022 = row[2022]
                pop2024 = row[2024]
                pop2026 = row[2026]
                area = row["Area"]

                cls = TYPE_MAP.get(gov_type)
                if cls is None:
                    # Unknown type in the source data — skip rather than
                    # invent a governorate/type that doesn't exist upstream.
                    continue

                gov = cls(
                    name, capital, gov_type,
                    pop2018, pop2020, pop2022, pop2024, pop2026, area,
                )

                # Run the ORIGINAL calculation methods, in the same order
                # the original Create.py script runs them.
                gov.Calc_Pop_Growth_Rate()
                gov.Calc_Pop_Density()
                gov.Calc_Growth_Rate_Drop()
                gov.Calc_Pred_Growth_Rate()
                gov.Calc_Pred_Pop_Count()
                gov.Service_Ratio()
                gov.Calc_Density_Classification()
                gov.Calc_Growth_Rate_Classification()
                gov.Calc_Risk_Analysis()
                gov.Future_Service()

                governorates.append(gov)

            self._governorates = governorates
            self._by_slug = {_slugify(g.Gov_Name): g for g in governorates}
            self._loaded = True

    # ------------------------------------------------------------------
    # Serialization helpers (dict conversion only — no new calculations)
    # ------------------------------------------------------------------
    @staticmethod
    def _to_summary_dict(gov) -> dict:
        latest_pop = gov.Pop_Count[-1]
        latest_density = gov.Pop_Density[-1] if gov.Pop_Density else None
        latest_growth = gov.Pop_Growth_Rate[-1] if gov.Pop_Growth_Rate else None
        return {
            "slug": _slugify(gov.Gov_Name),
            "name": gov.Gov_Name,
            "capital": gov.Gov_Capital,
            "type": gov.Gov_Type,
            "area": gov.Area,
            "population_2026": latest_pop,
            "population_density": latest_density,
            "latest_growth_rate": latest_growth,
            "risk_state": gov.Risk_State,
        }

    @staticmethod
    def _to_full_dict(gov) -> dict:
        return {
            "slug": _slugify(gov.Gov_Name),
            "name": gov.Gov_Name,
            "capital": gov.Gov_Capital,
            "type": gov.Gov_Type,
            "area": gov.Area,
            "population_history": {
                str(year): pop for year, pop in zip(YEARS, gov.Pop_Count)
            },
            "population_density_history": {
                str(year): dens for year, dens in zip(YEARS, gov.Pop_Density)
            },
            "growth_rate_history": {
                # growth rate i corresponds to the interval YEARS[i] -> YEARS[i+1]
                f"{YEARS[i]}-{YEARS[i+1]}": rate
                for i, rate in enumerate(gov.Pop_Growth_Rate)
            },
            "growth_rate_drop": gov.Growth_Rate_Drop,
            "avg_growth_rate_drop": gov.Avg_Growth_Rate_Drop,
            "classification": {
                "density_state": gov.Density_State,
                "growth_rate_state": gov.Growth_Rate_State,
                "risk_state": gov.Risk_State,
            },
            "predictions": {
                "years": PRED_YEARS,
                "predicted_growth_rate": gov.Pred_Growth_Rate,
                "predicted_population": gov.Pred_Pop_Count,
            },
            "services": {
                "schools": gov.School_Number,
                "hospitals": gov.Hospital_Number,
                "police_stations": gov.Police_Number,
                "ambulances": gov.Ambulance_Number,
                "fire_stations": gov.Fire_Station_Number,
            },
            "future_services": {
                "years": PRED_YEARS,
                "schools": gov.Future_School_Number,
                "hospitals": gov.Future_Hospital_Number,
                "police_stations": gov.Future_Police_Number,
                "ambulances": gov.Future_Ambulance_Number,
                "fire_stations": gov.Future_Fire_Station_Number,
            },
        }

    # ------------------------------------------------------------------
    # Public API used by the Flask routes
    # ------------------------------------------------------------------
    def list_governorates(self) -> list:
        self._load()
        return [self._to_summary_dict(g) for g in self._governorates]

    def get_governorate(self, slug: str):
        self._load()
        gov = self._by_slug.get(_slugify(slug))
        if gov is None:
            return None
        return self._to_full_dict(gov)

    def get_predictions(self, slug: str):
        full = self.get_governorate(slug)
        if full is None:
            return None
        return {
            "slug": full["slug"],
            "name": full["name"],
            "population_history": full["population_history"],
            "growth_rate_history": full["growth_rate_history"],
            "classification": full["classification"],
            "predictions": full["predictions"],
        }

    def get_services(self, slug: str):
        full = self.get_governorate(slug)
        if full is None:
            return None
        return {
            "slug": full["slug"],
            "name": full["name"],
            "type": full["type"],
            "services": full["services"],
            "future_services": full["future_services"],
        }

    def get_dashboard_stats(self) -> dict:
        self._load()
        govs = self._governorates
        if not govs:
            return {}

        total_population = sum(g.Pop_Count[-1] for g in govs)
        highest_pop = max(govs, key=lambda g: g.Pop_Count[-1])
        highest_density = max(govs, key=lambda g: g.Pop_Density[-1])
        highest_growth = max(govs, key=lambda g: g.Pop_Growth_Rate[-1])

        by_type_counts = {}
        for g in govs:
            by_type_counts[g.Gov_Type] = by_type_counts.get(g.Gov_Type, 0) + 1

        by_risk_counts = {}
        for g in govs:
            by_risk_counts[g.Risk_State] = by_risk_counts.get(g.Risk_State, 0) + 1

        total_predicted_services = {
            "schools": sum(g.School_Number for g in govs),
            "hospitals": sum(g.Hospital_Number for g in govs),
            "police_stations": sum(g.Police_Number for g in govs),
            "ambulances": sum(g.Ambulance_Number for g in govs),
            "fire_stations": sum(g.Fire_Station_Number for g in govs),
        }

        return {
            "governorate_count": len(govs),
            "total_population_2026": total_population,
            "highest_population": {
                "name": highest_pop.Gov_Name,
                "slug": _slugify(highest_pop.Gov_Name),
                "value": highest_pop.Pop_Count[-1],
            },
            "highest_density": {
                "name": highest_density.Gov_Name,
                "slug": _slugify(highest_density.Gov_Name),
                "value": highest_density.Pop_Density[-1],
            },
            "highest_growth_rate": {
                "name": highest_growth.Gov_Name,
                "slug": _slugify(highest_growth.Gov_Name),
                "value": highest_growth.Pop_Growth_Rate[-1],
            },
            "governorates_by_type": by_type_counts,
            "governorates_by_risk": by_risk_counts,
            "total_predicted_services_2026": total_predicted_services,
            "population_over_time": {
                str(year): sum(g.Pop_Count[i] for g in govs)
                for i, year in enumerate(YEARS)
            },
        }


# Single shared instance used by the Flask routes.
project_service = ProjectService()
