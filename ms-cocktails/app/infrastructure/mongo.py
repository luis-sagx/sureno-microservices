import os
from datetime import UTC, datetime

from bson import ObjectId
from pymongo import MongoClient


class MongoRecipeRepository:
    def __init__(self, uri: str | None = None, database: str | None = None):
        db_name = database or os.getenv("MONGODB_DATABASE", "cocktails_db")
        self.client = MongoClient(
            uri or os.getenv("MONGODB_URI", "mongodb://localhost:27017"),
            username=os.getenv("MONGODB_USERNAME"),
            password=os.getenv("MONGODB_PASSWORD"),
            authSource=os.getenv("MONGODB_AUTH_SOURCE", db_name),
            serverSelectionTimeoutMS=3000,
        )
        self.recipes = self.client[db_name]["recipes"]
        self._indexes_ready = False

    def _ensure_indexes(self) -> None:
        if not self._indexes_ready:
            self.recipes.create_index([("active", 1), ("name", 1)])
            self.recipes.create_index("related_product_ids")
            self._indexes_ready = True

    def list_recipes(self, product_id: str | None = None, include_inactive: bool = False) -> list[dict]:
        self._ensure_indexes()
        query: dict = {} if include_inactive else {"active": True}
        if product_id:
            query["related_product_ids"] = product_id
        return [self._serialize(item) for item in self.recipes.find(query).sort("name", 1)]

    def get_recipe(self, recipe_id: str, include_inactive: bool = False) -> dict | None:
        self._ensure_indexes()
        if not ObjectId.is_valid(recipe_id):
            return None
        query: dict = {"_id": ObjectId(recipe_id)}
        if not include_inactive:
            query["active"] = True
        item = self.recipes.find_one(query)
        return self._serialize(item) if item else None

    def create_recipe(self, values: dict) -> dict:
        self._ensure_indexes()
        now = datetime.now(UTC)
        document = {**values, "active": True, "created_at": now, "updated_at": now}
        result = self.recipes.insert_one(document)
        return self.get_recipe(str(result.inserted_id), include_inactive=True)  # type: ignore[return-value]

    def update_recipe(self, recipe_id: str, values: dict) -> dict | None:
        self._ensure_indexes()
        if not ObjectId.is_valid(recipe_id):
            return None
        self.recipes.update_one(
            {"_id": ObjectId(recipe_id)}, {"$set": {**values, "updated_at": datetime.now(UTC)}}
        )
        return self.get_recipe(recipe_id, include_inactive=True)

    def seed_if_empty(self, recipes: list[dict]) -> None:
        self._ensure_indexes()
        if not recipes or self.recipes.count_documents({}) > 0:
            return
        now = datetime.now(UTC)
        self.recipes.insert_many(
            [{**recipe, "created_at": now, "updated_at": now} for recipe in recipes]
        )

    def refresh_seeded_preparation(self, name: str, previous: list[str], replacement: list[str]) -> None:
        self._ensure_indexes()
        self.recipes.update_many(
            {
                "name": name,
                "created_by": "system-seed",
                "updated_by": "system-seed",
                "preparation": previous,
            },
            {"$set": {"preparation": replacement, "updated_at": datetime.now(UTC)}},
        )

    @staticmethod
    def _serialize(item: dict) -> dict:
        result = {key: value for key, value in item.items() if key != "_id"}
        result["id"] = str(item["_id"])
        return result
