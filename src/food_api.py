"""Retrieve food information from Open Food Facts."""

import json
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


API_URL = "https://world.openfoodfacts.org/api/v2/product/{barcode}.json"
BARCODE_LENGTHS = {8, 12, 13, 14}


class FoodAPIError(RuntimeError):
    """Raised when the food service cannot provide a usable response."""


def get_food(barcode: str) -> dict[str, Any] | None:
    """Return basic nutrition data for *barcode*, or ``None`` if unknown."""
    _validate_barcode(barcode)
    payload = _request_product(barcode)

    if payload.get("status") != 1 or not isinstance(payload.get("product"), dict):
        return None

    return _food_from_product(payload["product"])


def _validate_barcode(barcode: str) -> None:
    if not isinstance(barcode, str):
        raise ValueError("barcode must be a string")
    if not barcode.isascii() or not barcode.isdigit():
        raise ValueError("barcode must contain ASCII digits only")
    if len(barcode) not in BARCODE_LENGTHS:
        raise ValueError("barcode must contain 8, 12, 13, or 14 digits")


def _request_product(barcode: str) -> dict[str, Any]:
    request = Request(
        API_URL.format(barcode=barcode),
        headers={"User-Agent": "food-management-app/1.0"},
    )
    try:
        with urlopen(request, timeout=10) as response:
            payload = json.load(response)
    except HTTPError as error:
        if error.code == 404:
            return {"status": 0}
        raise FoodAPIError("food service returned an error") from error
    except (URLError, TimeoutError, json.JSONDecodeError) as error:
        raise FoodAPIError("food service is unavailable") from error

    if not isinstance(payload, dict):
        raise FoodAPIError("food service returned an invalid response")
    return payload


def _food_from_product(product: dict[str, Any]) -> dict[str, Any]:
    nutriments = product.get("nutriments")
    if not isinstance(nutriments, dict):
        nutriments = {}

    return {
        "product_name": product.get("product_name"),
        "calories": nutriments.get("energy-kcal_100g"),
        "protein": nutriments.get("proteins_100g"),
        "fat": nutriments.get("fat_100g"),
        "carbohydrates": nutriments.get("carbohydrates_100g"),
    }
