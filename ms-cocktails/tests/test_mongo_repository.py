from bson import ObjectId

from app.infrastructure import mongo


class Cursor(list):
    def sort(self, key, direction):
        return Cursor(sorted(self, key=lambda item: item.get(key), reverse=direction < 0))


class Collection:
    def __init__(self): self.documents, self.indexes = [], []
    def create_index(self, *args, **kwargs): self.indexes.append((args, kwargs))
    def _matches(self, document, query):
        return all(value in document.get(key, []) if key == "related_product_ids" else document.get(key) == value for key, value in query.items())
    def find(self, query): return Cursor(d for d in self.documents if self._matches(d, query))
    def find_one(self, query): return next((d for d in self.documents if self._matches(d, query)), None)
    def insert_one(self, document):
        item = {**document, "_id": ObjectId()}
        self.documents.append(item)
        return type("InsertResult", (), {"inserted_id": item["_id"]})()
    def update_one(self, query, update):
        document = self.find_one(query)
        if document: document.update(update.get("$set", {}))
    def update_many(self, query, update):
        for document in self.find(query):
            document.update(update.get("$set", {}))
    def count_documents(self, _query): return len(self.documents)
    def insert_many(self, documents): self.documents.extend({**d, "_id": ObjectId()} for d in documents)


class Database:
    def __init__(self): self.collection = Collection()
    def __getitem__(self, _name): return self.collection


class Client:
    def __init__(self, *_args, **_kwargs): self.database = Database()
    def __getitem__(self, _name): return self.database


def test_recipe_repository_filters_creates_updates_and_seeds_only_when_empty(monkeypatch):
    monkeypatch.setattr(mongo, "MongoClient", Client)
    repository = mongo.MongoRecipeRepository(database="test")
    repository.seed_if_empty([{"name": "Mojito", "related_product_ids": ["p1"], "active": True}])
    assert len(repository.list_recipes(product_id="p1")) == 1
    assert repository.list_recipes(product_id="p2") == []
    repository.seed_if_empty([{"name": "Ignored"}])
    created = repository.create_recipe({"name": "Daiquiri", "related_product_ids": ["p2"]})
    assert created["active"] is True
    assert repository.get_recipe("invalid") is None
    assert repository.get_recipe(created["id"])["name"] == "Daiquiri"
    assert repository.update_recipe("invalid", {}) is None
    assert repository.update_recipe(created["id"], {"name": "Frozen Daiquiri"})["name"] == "Frozen Daiquiri"
    assert len(repository.list_recipes(include_inactive=True)) == 2


def test_recipe_repository_serialization_and_empty_seed():
    identifier = ObjectId()
    assert mongo.MongoRecipeRepository._serialize({"_id": identifier, "name": "Mojito"}) == {
        "id": str(identifier), "name": "Mojito"
    }
    repository = mongo.MongoRecipeRepository.__new__(mongo.MongoRecipeRepository)
    repository.recipes = Collection()
    repository._indexes_ready = False
    repository.seed_if_empty([])
    assert repository.recipes.documents == []


def test_refresh_seeded_preparation_only_updates_exact_untouched_seed(monkeypatch):
    monkeypatch.setattr(mongo, "MongoClient", Client)
    repository = mongo.MongoRecipeRepository(database="test")
    original = ["Mezcla y sirve."]
    expanded = ["Enfría el vaso.", "Mezcla los ingredientes.", "Sirve."]
    seed = {
        "name": "Blue Citrus", "created_by": "system-seed", "updated_by": "system-seed",
        "preparation": original, "ingredients": ["Blue Vodka"], "related_product_ids": ["product-vodka"],
    }
    repository.seed_if_empty([
        {**seed, "active": False},
        {**seed, "updated_by": "admin", "active": True},
        {**seed, "created_by": "admin", "active": True},
        {**seed, "preparation": ["Preparación personalizada."], "active": True},
        {**seed, "name": "Otro cóctel", "active": True},
    ])
    original_rows = [document.copy() for document in repository.recipes.documents]

    repository.refresh_seeded_preparation("Blue Citrus", original, expanded)
    refreshed = [document.copy() for document in repository.recipes.documents]
    repository.refresh_seeded_preparation("Blue Citrus", original, expanded)

    assert refreshed[0]["preparation"] == expanded
    assert {key: value for key, value in refreshed[0].items() if key not in {"preparation", "updated_at"}} == {
        key: value for key, value in original_rows[0].items() if key not in {"preparation", "updated_at"}
    }
    assert refreshed[1:] == original_rows[1:]
    assert repository.recipes.documents == refreshed
