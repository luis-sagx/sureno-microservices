from app.infrastructure.mongo import DEFAULT_FAQS, MongoFAQRepository


class FakeFAQCollection:
    def __init__(self):
        self.documents = {
            "registro-general": {"slug": "registro-general", "answer": "Respuesta anterior"},
            "solicitar-cuenta-comercial": {
                "slug": "solicitar-cuenta-comercial",
                "answer": "Respuesta administrada",
                "updated_by": "admin-user",
            },
        }

    def find_one(self, query, projection=None):
        return self.documents.get(query["slug"])

    def update_one(self, query, update, upsert=False):
        document = self.documents.get(query["slug"])
        if document is not None and "$set" in update:
            document.update(update["$set"])
        elif document is None and upsert and "$setOnInsert" in update:
            self.documents[query["slug"]] = update["$setOnInsert"]


def test_default_refresh_updates_system_faqs_without_overwriting_admin_edits():
    repository = MongoFAQRepository.__new__(MongoFAQRepository)
    repository.faqs = FakeFAQCollection()

    repository._seed_defaults()

    registration = next(faq for faq in DEFAULT_FAQS if faq["slug"] == "registro-general")
    assert repository.faqs.documents["registro-general"]["answer"] == registration["answer"]
    assert repository.faqs.documents["solicitar-cuenta-comercial"]["answer"] == "Respuesta administrada"
