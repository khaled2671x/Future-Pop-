"""
Small helpers to keep every API response in the same
{"success": ..., "data": ...} / {"success": false, "error": ...} shape.
"""


def success(data):
    return {"success": True, "data": data}


def error(message, status_code=400):
    return {"success": False, "error": message}, status_code
