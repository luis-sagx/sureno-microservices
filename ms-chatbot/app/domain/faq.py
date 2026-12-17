import re
import unicodedata
from dataclasses import dataclass


@dataclass(frozen=True)
class FAQEntry:
    id: str
    question: str
    answer: str
    keywords: tuple[str, ...]
    active: bool


STOP_WORDS = {
    "a", "al", "algo", "como", "con", "cual", "cuales", "cuanto", "de", "del",
    "donde", "el", "ella", "ellas", "ellos", "en", "es", "esta", "este", "esto",
    "la", "las", "lo", "los", "mi", "mis", "o", "para", "por", "que", "se", "si",
    "su", "sus", "te", "tu", "tus", "un", "una", "uno", "unos", "unas", "y",
    "yo", "me", "nos", "les", "le", "puedo", "pueden", "quiero", "quisiera", "necesito",
    "tengo", "tienen", "hay", "favor", "porfavor", "ustedes", "ser",
}

SYNONYMS = {
    "compro": "comprar", "compra": "comprar", "compras": "comprar", "comprar": "comprar",
    "adquiero": "comprar", "adquirir": "comprar", "pido": "comprar", "pedir": "comprar",
    "ordenar": "comprar", "ordeno": "comprar",
    "tienda": "negocio", "tiendas": "negocio", "empresa": "negocio", "empresas": "negocio",
    "local": "negocio", "locales": "negocio", "comercio": "negocio", "comerciantes": "negocio",
    "volumen": "mayorista", "volumenes": "mayorista", "mayoreo": "mayorista", "mayorista": "mayorista",
    "mayoristas": "mayorista",
    "registrar": "registro", "registrarme": "registro", "registrarse": "registro",
    "registrado": "registro", "registrada": "registro", "afiliar": "registro",
    "afiliarme": "registro", "inscribirme": "registro", "inscribir": "registro",
    "inventario": "stock", "existencia": "stock", "existencias": "stock", "disponibilidad": "stock",
    "disponible": "stock", "agotado": "stock", "agotada": "stock", "termino": "stock",
    "terminaron": "stock", "terminada": "stock", "terminadas": "stock",
}


def normalize(value: str) -> str:
    folded = unicodedata.normalize("NFKD", value.casefold())
    without_accents = "".join(char for char in folded if not unicodedata.combining(char))
    return " ".join(re.findall(r"[a-z0-9]+", without_accents))


def terms(value: str) -> set[str]:
    result = set()
    for token in normalize(value).split():
        if token in STOP_WORDS or len(token) < 3:
            continue
        if token.endswith("s") and len(token) > 4:
            token = token[:-1]
        result.add(SYNONYMS.get(token, token))
    return result


def match_faq(question: str, entries: list[FAQEntry]) -> FAQEntry | None:
    query = terms(question)
    if not query:
        return None
    best: tuple[float, FAQEntry] | None = None
    single_term_matches: list[FAQEntry] = []
    exact_keyword_matches: list[FAQEntry] = []
    for entry in entries:
        if not entry.active:
            continue
        faq_terms = terms(entry.question)
        keyword_terms: set[str] = set()
        for keyword in entry.keywords:
            keyword_terms.update(terms(keyword))
        faq_terms.update(keyword_terms)
        overlap = len(query & faq_terms)
        if len(query) == 1 and overlap:
            single_term_matches.append(entry)
        if len(query) == 1 and query & keyword_terms:
            exact_keyword_matches.append(entry)
        score = 2 * overlap / (len(query) + len(faq_terms)) if query and faq_terms else 0
        if best is None or score > best[0]:
            best = (score, entry)
    if len(query) == 1 and len(exact_keyword_matches) == 1:
        return exact_keyword_matches[0]
    if len(query) == 1 and len(single_term_matches) == 1:
        return single_term_matches[0]
    return best[1] if best and best[0] >= 0.32 else None
