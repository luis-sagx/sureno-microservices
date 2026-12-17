import os
from datetime import UTC, datetime

from bson import ObjectId
from pymongo import MongoClient


class MongoRuleRepository:
    def __init__(self, uri: str | None = None, database: str | None = None):
        db_name = database or os.getenv("MONGODB_DATABASE", "recommendations_db")
        self.client = MongoClient(
            uri or os.getenv("MONGODB_URI", "mongodb://localhost:27017"),
            username=os.getenv("MONGODB_USERNAME"),
            password=os.getenv("MONGODB_PASSWORD"),
            authSource=os.getenv("MONGODB_AUTH_SOURCE", db_name),
            serverSelectionTimeoutMS=3000,
        )
        self.rules = self.client[db_name]["recommendation_rules"]
        self._indexes_ready = False

    def _ensure_indexes(self) -> None:
        if not self._indexes_ready:
            self.rules.create_index("event", unique=True)
            self._indexes_ready = True

    def _seed_defaults(self) -> None:
        defaults = [
            {"event": "reunion", "label": "Reunión", "category_ids": [], "max_products": 3},
            {"event": "fiesta", "label": "Fiesta", "category_ids": [], "max_products": 4},
            {"event": "celebracion", "label": "Celebración", "category_ids": [], "max_products": 4},
        ]
        now = datetime.now(UTC)
        for rule in defaults:
            self.rules.update_one(
                {"event": rule["event"]},
                {"$setOnInsert": {**rule, "active": True, "created_at": now, "updated_at": now}},
                upsert=True,
            )

    def list_rules(self, include_inactive: bool = False) -> list[dict]:
        self._ensure_indexes()
        self._seed_defaults()
        query = {} if include_inactive else {"active": True}
        return [self._serialize(item) for item in self.rules.find(query).sort("event", 1)]

    def find_rule(self, event: str) -> dict | None:
        self._ensure_indexes()
        self._seed_defaults()
        item = self.rules.find_one({"event": event.casefold(), "active": True})
        return self._serialize(item) if item else None

    def create_rule(self, values: dict) -> dict:
        self._ensure_indexes()
        now = datetime.now(UTC)
        document = {**values, "active": True, "created_at": now, "updated_at": now}
        result = self.rules.insert_one(document)
        return self._serialize(self.rules.find_one({"_id": result.inserted_id}))

    def update_rule(self, rule_id: str, values: dict) -> dict | None:
        self._ensure_indexes()
        if not ObjectId.is_valid(rule_id):
            return None
        self.rules.update_one(
            {"_id": ObjectId(rule_id)}, {"$set": {**values, "updated_at": datetime.now(UTC)}}
        )
        item = self.rules.find_one({"_id": ObjectId(rule_id)})
        return self._serialize(item) if item else None

    def deactivate_rule(self, rule_id: str) -> dict | None:
        return self.update_rule(rule_id, {"active": False})

    @staticmethod
    def _serialize(item: dict) -> dict:
        result = {key: value for key, value in item.items() if key != "_id"}
        result["id"] = str(item["_id"])
        return result
