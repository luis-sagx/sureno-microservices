import os
from uuid import uuid4
from datetime import UTC, datetime

from bson import ObjectId
from pymongo import MongoClient

from app.domain.faq import FAQEntry


DEFAULT_FAQS = [
    {
        "slug": "registro-general",
        "question": "¿Cómo me registro en Sureño?",
        "answer": "Abre el icono de cuenta y, en la pantalla de inicio de sesión, pulsa Regístrate aquí; también puedes entrar directamente en /registro. Elige Particular (B2C) o Negocio (B2B), completa el formulario y crea tu usuario y contraseña. Después puedes iniciar sesión en /login. Para registrar pedidos, tu identidad debe estar verificada y debes ser mayor de edad.",
        "keywords": ["registro", "registrarme", "crear cuenta", "inscribirme", "usuario", "donde", "particular", "b2c"],
        "category": "cuentas",
    },
    {
        "slug": "solicitar-cuenta-comercial",
        "question": "¿Cómo solicito una cuenta comercial B2B?",
        "answer": "En /registro elige Negocio (B2B) y completa el RUC y los datos del negocio y su representante. La solicitud queda pendiente hasta que administración la revise; los precios mayoristas se habilitan cuando sea aprobada.",
        "keywords": ["mayorista", "negocio", "micromercado", "cajas", "ruc", "b2b", "comercial"],
        "category": "cuentas",
    },
    {
        "slug": "comprar-por-cajas",
        "question": "¿Puedo comprar por cajas como cliente particular?",
        "answer": "Sí. Los clientes particulares pueden pedir unidades o cajas. Las tarifas comerciales son exclusivas para cuentas B2B aprobadas.",
        "keywords": ["b2c", "minorista", "unidad", "caja", "particular"],
        "category": "compras",
    },
    {
        "slug": "comprar-paso-a-paso",
        "question": "¿Cómo hago un pedido?",
        "answer": "Abre /catalogo, elige un producto y su presentación, y pulsa Agregar al carrito. Luego entra en /carrito, revisa las cantidades y selecciona Registrar pedido. El pedido queda como solicitud para que Sureño confirme disponibilidad; no se realiza un pago en línea. El subtotal mínimo B2C es USD 20.",
        "keywords": ["comprar", "compra", "pedido", "carrito", "agregar", "finalizar", "catalogo", "pagar"],
        "category": "compras",
    },
    {
        "slug": "seguimiento-pedidos",
        "question": "¿Dónde consulto el estado de mi pedido?",
        "answer": "Inicia sesión y abre Pedidos en el menú o entra en /pedidos. Ahí puedes consultar el historial y el estado de cada solicitud, como pendiente, en preparación o entregada.",
        "keywords": ["seguimiento", "estado", "historial", "rastrear", "pedido", "orden", "entrega"],
        "category": "compras",
    },
    {
        "slug": "consultar-precios",
        "question": "¿Dónde veo los precios de los productos?",
        "answer": "Entra en /catalogo, abre el detalle de un producto y cambia la presentación entre Unidad y Caja completa para consultar su precio. Las tarifas mayoristas solo aparecen con una cuenta B2B aprobada.",
        "keywords": ["precio", "precios", "costo", "cuanto cuesta", "tarifa", "unidad", "caja", "mayorista"],
        "category": "productos",
    },
    {
        "slug": "usar-recomendaciones",
        "question": "¿Cómo funcionan las recomendaciones?",
        "answer": "Abre /recomendaciones, elige el tipo de evento e indica tu presupuesto. El sistema muestra combinaciones sugeridas; selecciona Ver detalle para revisar los productos y sus precios antes de agregarlos al carrito.",
        "keywords": ["recomendación", "recomendaciones", "sugerencia", "evento", "presupuesto", "elegir", "combinar"],
        "category": "productos",
    },
    {
        "slug": "consultar-cocteles",
        "question": "¿Dónde encuentro recetas de cócteles?",
        "answer": "Abre /cocteles desde el menú. Puedes consultar cada receta, sus ingredientes y los pasos de preparación.",
        "keywords": ["coctel", "cocteles", "receta", "recetas", "ingredientes", "preparación"],
        "category": "productos",
    },
    {
        "slug": "verificacion-identidad",
        "question": "¿Por qué debo verificar mi identidad?",
        "answer": "La plataforma requiere que los compradores sean mayores de edad y tengan su identidad verificada antes de registrar pedidos.",
        "keywords": ["cedula", "edad", "verificacion", "verificar", "mayor de edad", "pedido"],
        "category": "cuentas",
    },
    {
        "slug": "disponibilidad-productos",
        "question": "¿La disponibilidad del catálogo garantiza existencias?",
        "answer": "La disponibilidad publicada es informativa. Sureño comprueba las existencias antes de confirmar una solicitud de pedido.",
        "keywords": ["stock", "existencias", "agotado", "disponible", "inventario"],
        "category": "productos",
    },
]


class MongoFAQRepository:
    def __init__(self, uri: str | None = None, database: str | None = None):
        db_name = database or os.getenv("MONGODB_DATABASE", "chatbot_db")
        self.client = MongoClient(
            uri or os.getenv("MONGODB_URI", "mongodb://localhost:27017"),
            username=os.getenv("MONGODB_USERNAME"),
            password=os.getenv("MONGODB_PASSWORD"),
            authSource=os.getenv("MONGODB_AUTH_SOURCE", db_name),
            serverSelectionTimeoutMS=3000,
        )
        self.faqs = self.client[db_name]["faqs"]
        self._indexes_ready = False

    def _ensure_indexes(self) -> None:
        if not self._indexes_ready:
            self.faqs.create_index([("active", 1), ("question", 1)])
            self.faqs.create_index("slug", unique=True, sparse=True)
            self._indexes_ready = True

    def _seed_defaults(self) -> None:
        now = datetime.now(UTC)
        for faq in DEFAULT_FAQS:
            existing = self.faqs.find_one({"slug": faq["slug"]})
            if existing is None:
                self.faqs.update_one(
                    {"slug": faq["slug"]},
                    {"$setOnInsert": {**faq, "active": True, "created_at": now, "updated_at": now}},
                    upsert=True,
                )
            elif "created_by" not in existing and "updated_by" not in existing:
                self.faqs.update_one(
                    {"slug": faq["slug"]},
                    {"$set": {**faq, "updated_at": now}},
                )

    def list_faqs(self, include_inactive: bool = False) -> list[dict]:
        self._ensure_indexes()
        self._seed_defaults()
        query = {} if include_inactive else {"active": True}
        return [self._serialize(item) for item in self.faqs.find(query).sort("question", 1)]

    def find_active_entries(self) -> list[FAQEntry]:
        self._ensure_indexes()
        self._seed_defaults()
        return [
            FAQEntry(
                id=str(item["_id"]),
                question=item["question"],
                answer=item["answer"],
                keywords=tuple(item.get("keywords", [])),
                active=item.get("active", True),
            )
            for item in self.faqs.find({"active": True})
        ]

    def create_faq(self, values: dict) -> dict:
        self._ensure_indexes()
        now = datetime.now(UTC)
        document = {"slug": f"custom-{uuid4().hex}", **values, "active": True, "created_at": now, "updated_at": now}
        result = self.faqs.insert_one(document)
        return self._serialize(self.faqs.find_one({"_id": result.inserted_id}))

    def update_faq(self, faq_id: str, values: dict) -> dict | None:
        self._ensure_indexes()
        if not ObjectId.is_valid(faq_id):
            return None
        self.faqs.update_one(
            {"_id": ObjectId(faq_id)}, {"$set": {**values, "updated_at": datetime.now(UTC)}}
        )
        item = self.faqs.find_one({"_id": ObjectId(faq_id)})
        return self._serialize(item) if item else None

    @staticmethod
    def _serialize(item: dict) -> dict:
        result = {key: value for key, value in item.items() if key != "_id"}
        result["id"] = str(item["_id"])
        return result
