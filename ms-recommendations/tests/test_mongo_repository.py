from bson import ObjectId

from app.infrastructure import mongo


class Cursor(list):
    def sort(self, key, direction):
        return Cursor(sorted(self, key=lambda item: item.get(key), reverse=direction < 0))


class Collection:
    def __init__(self):
        self.documents = []
        self.indexes = []

    def create_index(self, *args, **kwargs):
        self.indexes.append((args, kwargs))

    def update_one(self, query, update, upsert=False):
        document = next((d for d in self.documents if all(d.get(k) == v for k, v in query.items())), None)
        if document is None and upsert:
            document = {**query, **update.get("$setOnInsert", {}), "_id": ObjectId()}
            self.documents.append(document)
        elif document is not None:
            document.update(update.get("$set", {}))

    def find(self, query):
        return Cursor(d for d in self.documents if all(d.get(k) == v for k, v in query.items()))

    def find_one(self, query):
        return next((d for d in self.documents if all(d.get(k) == v for k, v in query.items())), None)

    def insert_one(self, document):
        item = {**document, "_id": ObjectId()}
        self.documents.append(item)
        return type("InsertResult", (), {"inserted_id": item["_id"]})()


class Database:
    def __init__(self):
        self.collection = Collection()

    def __getitem__(self, _name):
        return self.collection


class Client:
    def __init__(self, *_args, **_kwargs):
        self.database = Database()

    def __getitem__(self, _name):
        return self.database


def test_rule_repository_seeds_lists_creates_updates_and_deactivates(monkeypatch):
    monkeypatch.setattr(mongo, "MongoClient", Client)
    repository = mongo.MongoRuleRepository(database="test")

    rules = repository.list_rules()
    assert len(rules) == 3
    assert rules == repository.list_rules()
    assert repository.find_rule("REUNION") is not None
    assert repository.find_rule("missing") is None

    created = repository.create_rule({"event": "graduation", "label": "Graduación"})
    assert created["active"] is True
    assert repository.update_rule("bad-id", {}) is None
    assert repository.update_rule(created["id"], {"label": "Graduación 2026"})["label"] == "Graduación 2026"
    assert repository.update_rule(str(ObjectId()), {}) is None
    assert repository.deactivate_rule(created["id"])["active"] is False
    assert repository.list_rules(include_inactive=True)[-1]["event"] == "reunion"


def test_rule_serialization_removes_object_id():
    identifier = ObjectId()
    assert mongo.MongoRuleRepository._serialize({"_id": identifier, "event": "fiesta"}) == {
        "id": str(identifier), "event": "fiesta"
    }
