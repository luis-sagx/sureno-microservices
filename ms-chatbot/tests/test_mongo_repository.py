from bson import ObjectId

from app.infrastructure import mongo


class Cursor(list):
    def sort(self, key, direction):
        return Cursor(sorted(self, key=lambda item: item.get(key), reverse=direction < 0))


class Collection:
    def __init__(self): self.documents, self.indexes = [], []
    def create_index(self, *args, **kwargs): self.indexes.append((args, kwargs))
    def find_one(self, query):
        return next((d for d in self.documents if all(d.get(k) == v for k, v in query.items())), None)
    def find(self, query):
        return Cursor(d for d in self.documents if all(d.get(k) == v for k, v in query.items()))
    def update_one(self, query, update, upsert=False):
        item = self.find_one(query)
        if item is None and upsert:
            self.documents.append({**query, **update.get("$setOnInsert", {}), "_id": ObjectId()})
        elif item is not None:
            item.update(update.get("$set", {}))
    def insert_one(self, values):
        item = {**values, "_id": ObjectId()}
        self.documents.append(item)
        return type("InsertResult", (), {"inserted_id": item["_id"]})()


class Database:
    def __init__(self): self.collection = Collection()
    def __getitem__(self, _name): return self.collection


class Client:
    def __init__(self, *_args, **_kwargs): self.database = Database()
    def __getitem__(self, _name): return self.database


def test_faq_repository_seeds_lists_creates_and_updates(monkeypatch):
    monkeypatch.setattr(mongo, "MongoClient", Client)
    repository = mongo.MongoFAQRepository(database="test")
    faqs = repository.list_faqs()
    assert len(faqs) == len(mongo.DEFAULT_FAQS)
    assert [faq["question"] for faq in repository.list_faqs()] == [faq["question"] for faq in faqs]
    entries = repository.find_active_entries()
    assert len(entries) == len(mongo.DEFAULT_FAQS)
    assert all(entry.active for entry in entries)

    created = repository.create_faq({"question": "Nueva pregunta", "answer": "Nueva respuesta", "keywords": []})
    assert created["active"] is True
    assert repository.update_faq("invalid", {}) is None
    assert repository.update_faq(created["id"], {"answer": "Editada"})["answer"] == "Editada"
    assert repository.update_faq(str(ObjectId()), {}) is None
    assert repository.list_faqs(include_inactive=True)


def test_faq_repository_refreshes_unmanaged_defaults_and_keeps_managed_entries(monkeypatch):
    monkeypatch.setattr(mongo, "MongoClient", Client)
    repository = mongo.MongoFAQRepository(database="test")
    default = mongo.DEFAULT_FAQS[0]
    repository.faqs.documents.append({
        **default, "_id": ObjectId(), "active": True, "answer": "old", "created_at": "old",
    })
    managed = mongo.DEFAULT_FAQS[1]
    repository.faqs.documents.append({
        **managed, "_id": ObjectId(), "active": True, "created_by": "admin", "answer": "custom",
    })
    repository.list_faqs()
    refreshed = repository.faqs.find_one({"slug": default["slug"]})
    preserved = repository.faqs.find_one({"slug": managed["slug"]})
    assert refreshed["answer"] == default["answer"]
    assert preserved["answer"] == "custom"


def test_faq_serialization_drops_internal_object_id():
    identifier = ObjectId()
    assert mongo.MongoFAQRepository._serialize({"_id": identifier, "question": "Pregunta"}) == {
        "id": str(identifier), "question": "Pregunta"
    }
