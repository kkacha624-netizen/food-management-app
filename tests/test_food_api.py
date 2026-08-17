import io
import json
import unittest
from unittest.mock import patch

from src.food_api import FoodAPIError, get_food


class APIResponse(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *args):
        self.close()


def response(payload):
    return APIResponse(json.dumps(payload).encode())


class GetFoodTests(unittest.TestCase):
    @patch("src.food_api.urlopen")
    def test_valid_barcode_returns_food_information(self, mock_urlopen):
        mock_urlopen.return_value = response(
            {
                "status": 1,
                "product": {
                    "product_name": "Test cereal",
                    "nutriments": {
                        "energy-kcal_100g": 380,
                        "proteins_100g": 9.5,
                        "fat_100g": 4.2,
                        "carbohydrates_100g": 72,
                    },
                },
            }
        )

        self.assertEqual(
            get_food("3017620422003"),
            {
                "product_name": "Test cereal",
                "calories": 380,
                "protein": 9.5,
                "fat": 4.2,
                "carbohydrates": 72,
            },
        )

    @patch("src.food_api.urlopen")
    def test_unknown_barcode_returns_none(self, mock_urlopen):
        mock_urlopen.return_value = response({"status": 0})

        self.assertIsNone(get_food("0000000000000"))

    def test_invalid_barcode_is_rejected(self):
        invalid_barcodes = [
            None,
            3017620422003,
            "",
            "123",
            "301762042200x",
            "３０１７６２０４２２００３",
        ]

        for barcode in invalid_barcodes:
            with self.subTest(barcode=barcode), self.assertRaises(ValueError):
                get_food(barcode)

    @patch("src.food_api.urlopen")
    def test_missing_nutrition_values_are_none(self, mock_urlopen):
        mock_urlopen.return_value = response(
            {"status": 1, "product": {"product_name": "Unknown nutrition"}}
        )

        self.assertEqual(
            get_food("3017620422003"),
            {
                "product_name": "Unknown nutrition",
                "calories": None,
                "protein": None,
                "fat": None,
                "carbohydrates": None,
            },
        )

    @patch("src.food_api.urlopen")
    def test_invalid_api_response_raises_food_api_error(self, mock_urlopen):
        mock_urlopen.return_value = response([])

        with self.assertRaises(FoodAPIError):
            get_food("3017620422003")
