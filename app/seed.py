from datetime import date, timedelta
import json
from pathlib import Path
import random
import re
from sqlalchemy.orm import Session
from app.models import (
    InstallmentPayment,
    Medicine,
    Partner,
    PartnerMedicinePrice,
    Purchase,
    PurchaseItem,
    Sale,
    SaleItem,
    StockMovement,
)

CATALOG_PATH = Path(__file__).resolve().parent / "medicine_catalog.json"

UNIT_MAP = {
    "BOX": "Box",
    "BTL": "Botol",
    "TUB": "Tube",
    "PCS": "Pcs",
    "POT": "Pot",
    "PAC": "Pack",
    "DOS": "Dos",
    "STRI": "Strip",
    "AMP": "Ampul",
    "GAL": "Galon",
    "KLG": "Kaleng",
    "ROL": "Roll",
    "PSG": "Pasang",
}

CATEGORY_RULES = [
    (
        "Alkes & Bahan Habis Pakai",
        [
            "ALKOHOL", "ALKAFIL", "AUTOCHECK", "BLOOD LANCET", "DISPOSIBLE",
            "EASY TOUCH", "FEEDING TUBE", "GEL USG", "HAND SOAP", "HANSAPLAST",
            "HANSCOEN", "HANSCOON", "HCG", "INFLO", "INFUS SET", "KAPAS",
            "KASA", "MUCCUS", "NASAL CANULA", "SARUNG TANGAN", "STERACATH",
            "STICK EASYTOUCH", "SUCTION CATHETER", "ULTRAFIX", "URINE BAG", "WELPASS",
        ],
    ),
    (
        "Injeksi & Infus",
        [
            "INJ", "INFUS", "DEXTROSE", "NATRIUM CHLORIDA", "RINGER LACTAT",
            "WATER FOR INJ", "CYCLO", "DEPO HARMONIS", "EPHINEPRINE", "LIDOCAIN",
            "OXYTOCIN", "TRICLOFEM", "SIDIADRYL INI",
        ],
    ),
    (
        "Obat Luar, Mata & Kulit",
        [
            "CREAM", "CR ", "SALEP", "OINT", "GEL", "LOTION", "JELLY", "POWDER",
            "EYE", "TETES MATA", "TM ", "TETES TELINGA", "EAR DROP", "BETADINE",
            "BALPIRIK", "BIOPLACENTON", "CALADINE", "CENDO", "ENBATIC", "ERLADERM",
            "ERLAMYCETIN", "ETT PLUS", "FRESHCARE", "FUNGIDERM", "GENOINT", "GPU",
            "GREEN OIL", "HEROCYN", "HICO", "HOTIN", "INSTO", "KALPANAX",
            "KETOCONAZOLE 2%", "KETOCONAZOLE CR", "LOCORIZ", "MICONAZOLE",
            "MIKAZOL", "MINYAK", "MKP", "MOMETASONE", "MY BABY", "NISAGON",
            "NOSIB", "ORSADERM", "OVISKIN", "PI KANG SHUANG", "POLIDENT", "ROHTO",
            "SCABITEN", "SOLINFEC", "SYNARCUS", "TANTUM", "TERIKORTIN", "VALBESON",
            "XIMETHA", "SAMCLOVIR 5",
        ],
    ),
    (
        "Antibiotik",
        [
            "AMOX", "AMPICILLIN", "AZITHROMYCIN", "CEFADROX", "CEFIXIME",
            "CIPROFLOX", "CLINDAMYCIN", "CLINOMA", "ERYTHRO", "ERYSANBE",
            "FLOXIFAR", "GEMAFLOX", "GIRABLOCK", "HELIXIM", "LEFLOX", "LINCOR",
            "LOSTACEF", "METRONIDAZOLE", "MIRAFLOX", "MIRATRIM", "BROADAMOX",
            "BROADAPEN", "HUFANOXYL", "SOLPENOX", "SULTRIMIX", "SUPER TETRA",
            "TOPCILLIN", "YUSIMOX", "CHLORAMPHENICOL", "ERBIFIN", "FG - THROCHES",
            "SELESNIZOLE", "SELESTRIM", "AMOSTERRA",
        ],
    ),
    (
        "Antidiabetes",
        ["METFORMIN", "GLIMEPIRIDE", "DIABIT"],
    ),
    (
        "Antihipertensi & Jantung",
        [
            "AMLODIPIN", "ATORVASTATIN", "BISOPHAR", "BISOPROLOL", "CANDESARTAN",
            "CAPTOPRIL", "CARAVIX", "CARDIPIN", "CLOPIDOGREL", "CORTAVAS",
            "FUROSEMIDE", "ISOSORBIDE", "LISINOPRIL", "PROPANOLOL", "SELESCARDIO",
            "SIMVASTATIN", "SPIRONOLACTONE", "TENSIFOR", "ALLOPURINOL", "PURINIC",
        ],
    ),
    (
        "Batuk, Flu & Pernapasan",
        [
            "AMBROXOL", "ANAKONIDIN", "BEROTEC", "BROCHIFAR", "BROMIFAR",
            "BRONCHOSAL", "BRONKAF", "COMBIVENT", "COPARCETIN", "DECOLGEN",
            "DEMACOLIN", "FLUANZA", "FLUCADEX", "FLUTOP", "GRANTUSIF",
            "GUAIFENESIN", "HUFAGRIP", "HUFASULVON", "IAFED", "INZA", "KONIDIN",
            "LODECON", "MIRADRYL", "MIRAPECT", "MIRAVON", "MIXAGRIP", "MOLASMA",
            "NEOZEP", "OBH", "OPTIFLU", "OSKADRYL", "PASABA", "PROAST",
            "PULMICORT", "QUANTIDEX", "SALBUTAMOL", "SALBUGEN", "SANADRYL",
            "SELEBROX", "SIDIADRYL", "SILADEX", "SIMFED", "TEOSAL", "TERA - F",
            "VENTOLIN", "VICKS", "ERPHAHEXIN", "ERPHAKAF", "NEO UNIBEBI",
            "TURPAS", "DEGIROL",
        ],
    ),
    (
        "Saluran Cerna",
        [
            "ANTASIDA", "ANFLAT", "ALUMY", "AMBEVEN", "BIOGASTRON", "CARSIDA",
            "COLIDIUM", "DIASTRIX", "DOMPERIDON", "DULCOLAX", "ENTEROSTOP",
            "HUFADON", "HUFAMAG", "IMODIAR", "KANINA", "KOMPOLAX", "LANSOPRAZOLE",
            "LECOZINC", "LODIA", "LOKEV", "MAAGEL", "MICROLAX", "MIRADON",
            "MIREPSA", "MOLAFAT", "MYLANTA", "OMEPRAZOLE", "ONDANS", "ORALIT",
            "PANTOPRAZOLE", "POLYSILANE", "PRATIFAR", "PRIMODIAR", "PROMAG",
            "RANACID", "RANIPHIL", "RANITIDIN", "REPASS", "SUCRALFAT",
            "SUPERHOID", "TASDIAR", "TITAN", "TRIANTA", "TRIOCID",
            "URSODEOXYCHOLIC", "VESPERUM", "TOLAK ANGIN",
        ],
    ),
    (
        "Analgesik & Demam",
        [
            "PARACETAMOL", "PANADOL", "SANMOL", "BODREX", "IBUPROFEN",
            "MEFENAMIC", "MEFENTAN", "MEFINAL", "DICLOFENAC", "MELOXICAM",
            "PIROXICAM", "KETOROLAC", "PARAMEX", "ARFEN", "ARFLAM", "AXAPROFEN",
            "CARGESIK", "ERLAGIN", "ERLAMOL", "FARSIFEN", "FASGO", "FASIDOL",
            "FAXIDEN", "FEMINAX", "FENAREN", "GRATHEOS", "MIRACLOVEN",
            "MIRADENE", "MIRASIC", "MIXALGIN", "NEO RHEUMACYL", "NEURALGIN",
            "OXCAM", "PACETIK", "PONSTAN", "RETROFEN", "SAMCOFENAC", "SELESMOL",
            "SELPYRON", "SOLASIC", "STIROLAC", "TERMOREX", "TRIMOL", "VOLTADEX",
            "BYE BYE FEVER", "KOOLFEVER", "PARACO", "PARANERVION", "PARATENZA",
            "PRIMPEN",
        ],
    ),
    (
        "Alergi & Kortikosteroid",
        [
            "ALERZIN", "CETIRIZINE", "CETRIZ", "CTM", "CARBIDU", "CARMESON",
            "DEXAMETHASONE", "DEXANEL", "DEXCLOSAN", "DEXTEEM", "IFIDEX",
            "KOFIREN", "LERZIN", "LORATADIN", "LORIHIS", "METHYLPREDNISOLONE",
            "METTY", "MEXON", "MIRATADIN", "ORPHEN", "PREDNISON", "PRONICY",
            "SOLDEXTAM", "SONAMIN", "TRISELA", "YEKAZONE", "ERPHACYP",
            "BETAHISTIN", "HISTIGO", "VERTILON", "SEREMIG", "ANTIMO",
        ],
    ),
    (
        "Vitamin & Suplemen",
        [
            "VITAMIN", "VITADE", "BENEURON", "BIONICOM", "CALCIFAR", "CALCIX",
            "CALKOMIR", "CAVICUR", "CAVIPLEX", "CEZZVIT", "CURVIPLEX", "ENERVON",
            "ERPHA NERVION", "ETABION", "FATIGON", "GOOD LIFE", "HEMAVITON",
            "HY - FOLIC", "IMBOOST", "MADU", "MAX E", "MAXIVON", "MIRABION",
            "MIRANEURO", "NERVION", "NEURO ATP", "NEUROTROPIC", "NIAZZVIT",
            "OXYCOBAL", "SANGOBION", "SELES B6", "SELES C", "SELESBION",
            "SELFERRO", "SIOBION", "SUPRAVIT", "ASTA PLUS", "KSR", "ZIFAGRA",
            "ELROID", "LELAP",
        ],
    ),
]

ANCHOR_NAMES = {
    "PARACETAMOL 500 MG KAPL 10X10 SLS",
    "AMOXICILLIN 500 MG KAPL 10X10 RAM",
    "SANMOL 500 MG TAB 25X4",
    "CEFADROXYL 500 MG KAPS 10X10 HJ",
    "ENERVON C KAPL 25X4",
    "AMLODIPINE 10 MG KAPL 10X10 SLS",
    "METFORMIN 500 MG TAB 20X10 HJ",
    "OMEPRAZOLE 20 MG KAPS 10X10",
    "IBUPROFEN 400 MG TAB 10X10",
    "CETIRIZINE HCL 10 MG TAB 10X10",
    "AZITHROMYCIN 500 MG KAPL 5X6",
    "BENEURON 10X10 TAB",
    "BETADINE SOLUTION 15 ML",
    "ANTASIDA DOEN SUSP 60 ML LUCAS",
    "SALBUTAMOL 4 MG TAB 10X10 IFI",
}


def normalize_unit(sat: str) -> str:
    clean = sat.strip().upper()
    return UNIT_MAP.get(clean, clean.title() if clean else "Box")


def categorize_medicine(name: str) -> str:
    upper = f" {name.upper()} "
    for category, keywords in CATEGORY_RULES:
        for kw in keywords:
            if kw in upper:
                return category
    return "Lainnya"


def round_500(value: float) -> float:
    return float(max(500, int(round(value / 500.0)) * 500))


def generate_pricing_and_stock(
    rng: random.Random,
    idx: int,
    name: str,
    unit: str,
    category: str,
    today: date,
    is_anchor: bool,
) -> dict:
    upper = name.upper()
    if unit == "Galon":
        low, high = 85000, 125000
    elif unit == "Box":
        if "STRIP" in upper and ("AUTOCHECK" in upper or "EASYTOUCH" in upper or "EASY TOUCH" in upper):
            low, high = 75000, 225000
        elif "EASY TOUCH GCU" in upper:
            low, high = 210000, 260000
        elif category == "Injeksi & Infus" or "INHALER" in upper or "COMBIVENT" in upper or "VENTOLIN" in upper:
            low, high = 65000, 185000
        elif category == "Alkes & Bahan Habis Pakai":
            low, high = 35000, 120000
        else:
            low, high = 24000, 145000
    elif unit == "Botol":
        if category == "Injeksi & Infus":
            low, high = 12000, 38000
        else:
            low, high = 8500, 45000
    elif unit == "Tube":
        low, high = 6500, 36000
    elif unit in ("Pcs", "Ampul", "Strip"):
        low, high = 4500, 28000
    else:  # Pot, Pack, Dos, Kaleng, Roll, Pasang
        low, high = 8000, 42000

    cost_price = round_500(rng.uniform(low, high))
    wholesale_price = float(round(cost_price * 1.25))  # +25% untuk Dokter / Grosir
    retail_price = float(round(cost_price * 1.30))     # +30% untuk Pasien / Umum

    letters = re.sub(r"[^A-Za-z]", "", name).upper()
    prefix = (letters[:3] or "MED")
    sku = f"OBT-{idx:04d}"
    batch_number = f"B26{prefix}-{idx:03d}"

    if is_anchor:
        stock = rng.randint(45, 110)
        min_stock = 15
        expiry_date = today + timedelta(days=rng.randint(240, 560))
    else:
        stock = rng.randint(18, 110)
        min_stock = rng.randint(10, 20)
        expiry_date = today + timedelta(days=rng.randint(150, 650))

    return {
        "sku": sku,
        "cost_price": cost_price,
        "wholesale_price": wholesale_price,
        "retail_price": retail_price,
        "stock": stock,
        "min_stock": min_stock,
        "batch_number": batch_number,
        "expiry_date": expiry_date,
    }


def seed_database(db: Session, force: bool = False) -> bool:
    """Populate database with the real 614-item pharmacy catalog and realistic B2B data."""
    if not force and db.query(Medicine).count() > 0:
        return False

    if force:
        db.query(InstallmentPayment).delete()
        db.query(SaleItem).delete()
        db.query(Sale).delete()
        db.query(PurchaseItem).delete()
        db.query(Purchase).delete()
        db.query(StockMovement).delete()
        db.query(PartnerMedicinePrice).delete()
        db.query(Partner).delete()
        db.query(Medicine).delete()
        db.commit()

    today = date.today()
    rng = random.Random(20261228)

    # 1. Load Real Medicine Catalog (~614 unique items)
    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))

    non_anchor_indices = [
        i for i, row in enumerate(catalog, start=1) if row["name"] not in ANCHOR_NAMES
    ]
    alert_pick = rng.sample(non_anchor_indices, k=min(27, len(non_anchor_indices)))
    low_stock_set = set(alert_pick[:10])
    out_of_stock_set = set(alert_pick[10:14])
    expiring_soon_set = set(alert_pick[14:24])
    expired_set = set(alert_pick[24:27])

    by_name: dict[str, Medicine] = {}
    med_objs: list[Medicine] = []

    for idx, row in enumerate(catalog, start=1):
        name = row["name"]
        unit = normalize_unit(row["sat"])
        category = categorize_medicine(name)
        is_anchor = name in ANCHOR_NAMES
        gen = generate_pricing_and_stock(rng, idx, name, unit, category, today, is_anchor)

        if idx in low_stock_set:
            gen["stock"] = rng.randint(3, 8)
            gen["min_stock"] = 12
        elif idx in out_of_stock_set:
            gen["stock"] = 0
            gen["min_stock"] = 12

        if idx in expiring_soon_set:
            gen["expiry_date"] = today + timedelta(days=rng.randint(25, 80))
        elif idx in expired_set:
            gen["expiry_date"] = today - timedelta(days=rng.randint(5, 15))

        med = Medicine(
            sku=gen["sku"],
            name=name,
            category=category,
            unit=unit,
            cost_price=gen["cost_price"],
            retail_price=gen["retail_price"],
            wholesale_price=gen["wholesale_price"],
            stock=gen["stock"],
            min_stock=gen["min_stock"],
            batch_number=gen["batch_number"],
            expiry_date=gen["expiry_date"],
        )
        med_objs.append(med)
        by_name[name] = med

    db.add_all(med_objs)
    db.flush()

    initial_movements = [
        StockMovement(
            medicine_id=m.id,
            movement_type="IN",
            quantity=m.stock,
            stock_before=0,
            stock_after=m.stock,
            reference_type="INITIAL",
            reference_code="INIT-SEED",
            notes="Saldo awal master obat",
        )
        for m in med_objs
    ]
    db.add_all(initial_movements)
    db.flush()

    # 2. Mitra B2B (Dokter & Apotek)
    partners_data = [
        {
            "partner_type": "DOKTER",
            "name": "Klinik Pratama dr. Hendra Wijaya",
            "pic_name": "dr. Hendra Wijaya",
            "address": "Jl. Ahmad Yani No. 45, Bandung",
            "phone": "0812-3456-7890",
        },
        {
            "partner_type": "APOTEK",
            "name": "Apotek Sehat Sentosa",
            "pic_name": "Apt. Rina Kusuma, S.Farm",
            "address": "Jl. Sudirman No. 112, Jakarta Selatan",
            "phone": "0813-9876-5432",
        },
        {
            "partner_type": "DOKTER",
            "name": "Praktek Mandiri dr. Siti Rahmawati",
            "pic_name": "dr. Siti Rahmawati, Sp.PD",
            "address": "Jl. Diponegoro No. 18, Surabaya",
            "phone": "0857-2233-4455",
        },
        {
            "partner_type": "APOTEK",
            "name": "Apotek Medika Jaya",
            "pic_name": "Budi Santoso",
            "address": "Jl. Malioboro No. 88, Yogyakarta",
            "phone": "0819-7788-9900",
        },
        {
            "partner_type": "DOKTER",
            "name": "Klinik Keluarga dr. Agus Pratama",
            "pic_name": "dr. Agus Pratama",
            "address": "Jl. Pemuda No. 23, Semarang",
            "phone": "0821-5566-7788",
        },
    ]

    # Generate additional partners deterministically to reach 100 DOKTER & 100 APOTEK (200 total)
    p_rng = random.Random(20261229)

    cities = [
        "Jakarta Pusat", "Jakarta Selatan", "Jakarta Barat", "Jakarta Timur",
        "Bandung", "Surabaya", "Yogyakarta", "Semarang",
        "Medan", "Makassar", "Denpasar", "Malang",
        "Bekasi", "Tangerang", "Depok", "Palembang",
    ]
    streets = [
        "Jl. Sudirman", "Jl. Ahmad Yani", "Jl. Diponegoro", "Jl. Gatot Subroto",
        "Jl. Gajah Mada", "Jl. Veteran", "Jl. Pahlawan", "Jl. Merdeka",
        "Jl. Pemuda", "Jl. Kartini", "Jl. Raya Bogor", "Jl. Hasanuddin",
        "Jl. Imam Bonjol", "Jl. Cendrawasih", "Jl. Melati", "Jl. Kenanga",
        "Jl. Mawar", "Jl. Anggrek", "Jl. Flamboyan", "Jl. Dahlia",
    ]
    phone_prefixes = ["0811", "0812", "0813", "0815", "0817", "0818", "0819", "0821", "0822", "0852", "0856", "0857", "0878"]

    doc_prefixes = ["Klinik Pratama", "Praktek Mandiri", "Klinik Keluarga", "Klinik Utama", "Poliklinik"]
    doc_first_names = [
        "Adi", "Ahmad", "Aisyah", "Andi", "Anisa", "Arif", "Ayu", "Bagus",
        "Bayu", "Bima", "Citra", "Dani", "Dewi", "Dian", "Dina", "Eka",
        "Fajar", "Farah", "Fitri", "Galih", "Gita", "Hadi", "Hana", "Haris",
        "Ilham", "Indah", "Irfan", "Joko", "Kartika", "Kurnia", "Laras", "Lia",
        "Lukman", "Maya", "Nadia", "Nanda", "Nita", "Nur", "Putra", "Putri",
        "Raka", "Rani", "Reza", "Rina", "Rizal", "Salsa", "Sandi", "Sari",
        "Taufik", "Teguh", "Tiara", "Tri", "Wahyu", "Wulan", "Yogi", "Yuni",
    ]
    doc_last_names = [
        "Pratama", "Wijaya", "Santoso", "Saputra", "Kusuma", "Setiawan",
        "Nugroho", "Hidayat", "Rahmawati", "Lestari", "Utami", "Wibowo",
        "Gunawan", "Suryadi", "Maulana", "Firmansyah", "Kurniawan", "Putranto",
        "Handayani", "Maharani", "Susanto", "Purnomo", "Permana", "Halim",
        "Mulyadi", "Nasution", "Simanjuntak", "Siregar", "Tanjung", "Harahap",
    ]
    specialties = ["", "", "Sp.PD", "Sp.A", "Sp.OG", "Sp.THT", "Sp.KK", "Sp.JP", "Sp.S", "Sp.B"]

    apt_brands = [
        "Sehat", "Medika", "Farma", "Bakti", "Karunia", "Berkah", "Prima", "Sentra",
        "Cahaya", "Harapan", "Kasih", "Lestari", "Maju", "Mulya", "Nusantara", "Pelita",
        "Permata", "Puri", "Rakyat", "Resep", "Saras", "Sinar", "Sumber", "Surya",
        "Tirta", "Utama", "Warga", "Zafira", "Abadi", "Amanah", "Anugerah", "Bahagia",
    ]
    apt_suffixes = [
        "Sentosa", "Jaya", "Mandiri", "Sejahtera", "Utama", "Abadi", "Husada", "Raya",
        "Plus", "Keluarga", "Baru", "Indah", "Makmur", "Bersama", "Perkasa", "Bintang",
        "Sakti", "Lancar", "Nusa", "Kencana", "Damai", "Harmoni", "Asri", "Ceria",
    ]

    used_names = {p["name"] for p in partners_data}
    used_phones = {p["phone"] for p in partners_data}

    def gen_phone() -> str:
        while True:
            ph = f"{p_rng.choice(phone_prefixes)}-{p_rng.randint(1000, 9999)}-{p_rng.randint(1000, 9999)}"
            if ph not in used_phones:
                used_phones.add(ph)
                return ph

    def gen_address(idx: int) -> str:
        city = cities[idx % len(cities)]
        street = p_rng.choice(streets)
        num = p_rng.randint(1, 220)
        return f"{street} No. {num}, {city}"

    # Existing anchor counts: 3 DOKTER, 2 APOTEK
    doc_needed = 100 - sum(1 for p in partners_data if p["partner_type"] == "DOKTER")
    apt_needed = 100 - sum(1 for p in partners_data if p["partner_type"] == "APOTEK")

    d_added = 0
    d_attempt = 0
    while d_added < doc_needed:
        d_attempt += 1
        fn = doc_first_names[(d_attempt * 7 + p_rng.randint(0, 10)) % len(doc_first_names)]
        ln = doc_last_names[(d_attempt * 11 + p_rng.randint(0, 10)) % len(doc_last_names)]
        prefix = doc_prefixes[d_added % len(doc_prefixes)]
        spec = p_rng.choice(specialties)
        name = f"{prefix} dr. {fn} {ln}"
        if name in used_names:
            continue
        used_names.add(name)
        pic = f"dr. {fn} {ln}, {spec}" if spec else f"dr. {fn} {ln}"
        partners_data.append(
            {
                "partner_type": "DOKTER",
                "name": name,
                "pic_name": pic,
                "address": gen_address(d_added),
                "phone": gen_phone(),
            }
        )
        d_added += 1

    a_added = 0
    a_attempt = 0
    while a_added < apt_needed:
        a_attempt += 1
        brand = apt_brands[(a_attempt * 5 + p_rng.randint(0, 8)) % len(apt_brands)]
        suffix = apt_suffixes[(a_attempt * 9 + p_rng.randint(0, 8)) % len(apt_suffixes)]
        city = cities[a_added % len(cities)]
        base_name = f"Apotek {brand} {suffix}"
        name = base_name if base_name not in used_names else f"{base_name} {city}"
        if name in used_names:
            continue
        used_names.add(name)
        fn = p_rng.choice(doc_first_names)
        ln = p_rng.choice(doc_last_names)
        partners_data.append(
            {
                "partner_type": "APOTEK",
                "name": name,
                "pic_name": f"Apt. {fn} {ln}, S.Farm",
                "address": gen_address(a_added + 3),
                "phone": gen_phone(),
            }
        )
        a_added += 1

    partners = [Partner(**p) for p in partners_data]
    db.add_all(partners)
    db.flush()

    # 2b. Harga Jual Khusus per Mitra (PartnerMedicinePrice)
    def safe_custom(med: Medicine, delta: float) -> float:
        price = round_500(med.wholesale_price + delta)
        return max(med.cost_price + 500, price)

    pcm_med = by_name["PARACETAMOL 500 MG KAPL 10X10 SLS"]
    amx_med = by_name["AMOXICILLIN 500 MG KAPL 10X10 RAM"]
    san_med = by_name["SANMOL 500 MG TAB 25X4"]
    mtf_med = by_name["METFORMIN 500 MG TAB 20X10 HJ"]
    ibu_med = by_name["IBUPROFEN 400 MG TAB 10X10"]
    env_med = by_name["ENERVON C KAPL 25X4"]
    omp_med = by_name["OMEPRAZOLE 20 MG KAPS 10X10"]
    ctz_med = by_name["CETIRIZINE HCL 10 MG TAB 10X10"]
    btd_med = by_name["BETADINE SOLUTION 15 ML"]

    custom_prices_seed = [
        # Klinik Pratama dr. Hendra Wijaya (Partner 0)
        (0, pcm_med, safe_custom(pcm_med, -2000)),
        (0, amx_med, safe_custom(amx_med, -3000)),
        (0, env_med, safe_custom(env_med, -2000)),
        # Apotek Sehat Sentosa (Partner 1)
        (1, pcm_med, safe_custom(pcm_med, -3500)),
        (1, amx_med, safe_custom(amx_med, -4500)),
        (1, san_med, safe_custom(san_med, -2500)),
        (1, mtf_med, safe_custom(mtf_med, -2500)),
        # Praktek Mandiri dr. Siti Rahmawati (Partner 2)
        (2, pcm_med, safe_custom(pcm_med, 2000)),
        (2, ibu_med, safe_custom(ibu_med, -1500)),
    ]

    # Add 25 additional unique sample custom prices across new Dokter & Apotek partners
    sample_meds = [pcm_med, amx_med, san_med, mtf_med, ibu_med, env_med, omp_med, ctz_med, btd_med]
    seen_custom_pairs = {(p_idx, med.id) for p_idx, med, _ in custom_prices_seed}
    candidate_indices = p_rng.sample(range(5, len(partners)), k=25)
    for p_idx in candidate_indices:
        med = p_rng.choice(sample_meds)
        if (p_idx, med.id) in seen_custom_pairs:
            continue
        seen_custom_pairs.add((p_idx, med.id))
        delta = p_rng.choice([-3500, -2500, -2000, -1500, -1000, 1000, 1500, 2000])
        custom_prices_seed.append((p_idx, med, safe_custom(med, delta)))

    db.add_all(
        [
            PartnerMedicinePrice(
                partner_id=partners[partner_idx].id,
                medicine_id=med.id,
                custom_price=custom_price,
            )
            for partner_idx, med, custom_price in custom_prices_seed
        ]
    )

    # 3. Pembelian Obat (Restock / Supplier) - across 4 months for charts
    purchases_seed = [
        {
            "supplier_name": "PT Kimia Farma Trading & Distribution",
            "supplier_invoice": "PBF-KF-202609-011",
            "purchase_date": today - timedelta(days=95),
            "notes": "Restock rutin Q3",
            "items": [
                ("AMOXICILLIN 500 MG KAPL 10X10 RAM", 30),
                ("PARACETAMOL 500 MG KAPL 10X10 SLS", 45),
            ],
        },
        {
            "supplier_name": "PT Enseval Putera Megatrading",
            "supplier_invoice": "PBF-ENS-202610-042",
            "purchase_date": today - timedelta(days=62),
            "notes": "Restock antibiotik & vitamin",
            "items": [
                ("ENERVON C KAPL 25X4", 40),
                ("AZITHROMYCIN 500 MG KAPL 5X6", 20),
            ],
        },
        {
            "supplier_name": "PT Bina San Prima",
            "supplier_invoice": "PBF-BSP-202611-089",
            "purchase_date": today - timedelta(days=34),
            "notes": "Pengadaan obat kronis & analgesik",
            "items": [
                ("METFORMIN 500 MG TAB 20X10 HJ", 25),
                ("IBUPROFEN 400 MG TAB 10X10", 35),
                ("BENEURON 10X10 TAB", 30),
            ],
        },
        {
            "supplier_name": "PT Tempo Scan Pacific",
            "supplier_invoice": "PBF-TSP-202612-105",
            "purchase_date": today - timedelta(days=6),
            "notes": "Restock bulan berjalan",
            "items": [
                ("AMOXICILLIN 500 MG KAPL 10X10 RAM", 20),
                ("OMEPRAZOLE 20 MG KAPS 10X10", 30),
                ("BETADINE SOLUTION 15 ML", 25),
            ],
        },
    ]

    for p_seed in purchases_seed:
        total_p = sum(qty * by_name[med_name].cost_price for med_name, qty in p_seed["items"])
        purch = Purchase(
            supplier_name=p_seed["supplier_name"],
            supplier_invoice=p_seed["supplier_invoice"],
            purchase_date=p_seed["purchase_date"],
            total_amount=total_p,
            notes=p_seed["notes"],
        )
        db.add(purch)
        db.flush()
        for med_name, qty in p_seed["items"]:
            med = by_name[med_name]
            buy_price = med.cost_price
            db.add(
                PurchaseItem(
                    purchase_id=purch.id,
                    medicine_id=med.id,
                    quantity=qty,
                    buy_price=buy_price,
                    subtotal=qty * buy_price,
                    batch_number=med.batch_number,
                    expiry_date=med.expiry_date,
                )
            )

    # Custom price lookup map for consistent seeded MITRA sales
    partner_custom_map = {
        (partners[p_idx].id, med.id): cp for p_idx, med, cp in custom_prices_seed
    }

    # 4. Transaksi Penjualan (Umum & Mitra B2B dengan status Lunas, Cicil, Belum Lunas, Jatuh Tempo)
    def create_seed_sale(
        inv_no: str,
        sale_date: date,
        customer_type: str,
        partner_idx: int | None,
        payment_scheme: str,
        payment_method: str,
        items_spec: list,
        discount: float = 0,
        paid_ratio: float = 0.0,
        paid_init: float | None = None,
        due_date: date | None = None,
        mark_settled_date: date | None = None,
        extra_ratio: float = 0.0,
        extra_date: date | None = None,
        extra_note: str = "Cicilan ke-2",
        notes: str = "",
    ):
        partner_id = partners[partner_idx].id if partner_idx is not None else None
        subtotal = 0.0
        sale_items_objs = []
        for med_name, qty in items_spec:
            med = by_name[med_name]
            if customer_type == "MITRA":
                unit_p = partner_custom_map.get((partner_id, med.id), med.wholesale_price)
            else:
                unit_p = med.retail_price
            sub = unit_p * qty
            subtotal += sub
            sale_items_objs.append((med, qty, unit_p, med.cost_price, sub))

        total_amount = max(0.0, subtotal - discount)
        if payment_scheme == "CASH":
            paid_amount = total_amount
        elif paid_init is not None:
            paid_amount = min(total_amount, paid_init)
        elif paid_ratio > 0:
            paid_amount = round_500(total_amount * paid_ratio)
        else:
            paid_amount = 0.0

        extra_payments = []
        if mark_settled_date and payment_scheme != "CASH" and paid_amount < total_amount:
            extra_payments.append(
                (mark_settled_date, total_amount - paid_amount, "Transfer", "Pelunasan termin 2")
            )
        elif extra_date and extra_ratio > 0 and paid_amount < total_amount:
            ep_amt = round_500(total_amount * extra_ratio)
            if paid_amount + ep_amt >= total_amount:
                ep_amt = max(0.0, total_amount - paid_amount - 100000)
            if ep_amt > 0:
                extra_payments.append((extra_date, ep_amt, "Transfer", extra_note))

        extra_total = sum(ep[1] for ep in extra_payments)
        total_paid = min(total_amount, paid_amount + extra_total)
        remaining = max(0.0, total_amount - total_paid)

        if remaining <= 0:
            status = "LUNAS"
            remaining = 0.0
        elif due_date and due_date < today:
            status = "JATUH_TEMPO"
        elif total_paid > 0:
            status = "CICIL"
        else:
            status = "BELUM_LUNAS"

        sale = Sale(
            invoice_number=inv_no,
            sale_date=sale_date,
            customer_type=customer_type,
            partner_id=partner_id,
            payment_scheme=payment_scheme,
            payment_method=payment_method,
            subtotal=subtotal,
            discount=discount,
            total_amount=total_amount,
            paid_amount=total_paid,
            remaining_amount=remaining,
            due_date=due_date,
            status=status,
            notes=notes,
        )
        db.add(sale)
        db.flush()

        for med, qty, unit_p, cost_p, sub in sale_items_objs:
            db.add(
                SaleItem(
                    sale_id=sale.id,
                    medicine_id=med.id,
                    quantity=qty,
                    unit_price=unit_p,
                    cost_price=cost_p,
                    subtotal=sub,
                )
            )

        if paid_amount > 0:
            db.add(
                InstallmentPayment(
                    sale_id=sale.id,
                    payment_date=sale_date,
                    amount=paid_amount,
                    payment_method=payment_method,
                    notes="Pembayaran awal / DP" if payment_scheme != "CASH" else "Pelunasan tunai",
                )
            )

        for ep_date, ep_amount, ep_method, ep_note in extra_payments:
            db.add(
                InstallmentPayment(
                    sale_id=sale.id,
                    payment_date=ep_date,
                    amount=ep_amount,
                    payment_method=ep_method,
                    notes=ep_note,
                )
            )

    # Historical & Current Month Sales
    create_seed_sale(
        inv_no="INV-202609-001",
        sale_date=today - timedelta(days=90),
        customer_type="MITRA",
        partner_idx=0,
        payment_scheme="CASH",
        payment_method="Transfer",
        items_spec=[("AMOXICILLIN 500 MG KAPL 10X10 RAM", 12), ("PARACETAMOL 500 MG KAPL 10X10 SLS", 20)],
        notes="Order klinik bulan September",
    )
    create_seed_sale(
        inv_no="INV-202610-002",
        sale_date=today - timedelta(days=58),
        customer_type="MITRA",
        partner_idx=1,
        payment_scheme="CICIL",
        payment_method="Transfer",
        items_spec=[("ENERVON C KAPL 25X4", 15), ("AZITHROMYCIN 500 MG KAPL 5X6", 10)],
        paid_ratio=0.5,
        due_date=today - timedelta(days=10),
        mark_settled_date=today - timedelta(days=25),
        notes="Cicilan lunas Apotek Sehat Sentosa",
    )
    create_seed_sale(
        inv_no="INV-202611-003",
        sale_date=today - timedelta(days=35),
        customer_type="MITRA",
        partner_idx=2,  # dr. Siti Rahmawati - OVERDUE!
        payment_scheme="CREDIT",
        payment_method="Transfer",
        items_spec=[("METFORMIN 500 MG TAB 20X10 HJ", 15), ("OMEPRAZOLE 20 MG KAPS 10X10", 12), ("AZITHROMYCIN 500 MG KAPL 5X6", 6)],
        due_date=today - timedelta(days=5),
        notes="Tempo 30 hari",
    )
    create_seed_sale(
        inv_no="INV-202611-004",
        sale_date=today - timedelta(days=28),
        customer_type="MITRA",
        partner_idx=3,  # Apotek Medika Jaya - OVERDUE CICIL!
        payment_scheme="CICIL",
        payment_method="Cash",
        items_spec=[("BENEURON 10X10 TAB", 18), ("AMOXICILLIN 500 MG KAPL 10X10 RAM", 12)],
        paid_ratio=0.35,
        due_date=today - timedelta(days=2),
        extra_ratio=0.25,
        extra_date=today - timedelta(days=14),
        extra_note="Cicilan ke-2",
        notes="Pembayaran bertahap 3x",
    )
    create_seed_sale(
        inv_no="INV-202612-005",
        sale_date=today - timedelta(days=18),
        customer_type="MITRA",
        partner_idx=0,  # dr. Hendra - Due in 3 days!
        payment_scheme="CICIL",
        payment_method="Transfer",
        items_spec=[("CEFADROXYL 500 MG KAPS 10X10 HJ", 8), ("IBUPROFEN 400 MG TAB 10X10", 15), ("BETADINE SOLUTION 15 ML", 12)],
        paid_ratio=0.4,
        due_date=today + timedelta(days=3),
        notes="DP 40%, sisa jatuh tempo 3 hari lagi",
    )
    create_seed_sale(
        inv_no="INV-202612-006",
        sale_date=today - timedelta(days=12),
        customer_type="MITRA",
        partner_idx=4,  # dr. Agus - Due in 6 days!
        payment_scheme="CREDIT",
        payment_method="Transfer",
        items_spec=[("ENERVON C KAPL 25X4", 12), ("CETIRIZINE HCL 10 MG TAB 10X10", 10)],
        due_date=today + timedelta(days=6),
        notes="Faktur tempo 18 hari",
    )
    create_seed_sale(
        inv_no="INV-202612-007",
        sale_date=today - timedelta(days=8),
        customer_type="UMUM",
        partner_idx=None,
        payment_scheme="CASH",
        payment_method="QRIS",
        items_spec=[("PARACETAMOL 500 MG KAPL 10X10 SLS", 3), ("ENERVON C KAPL 25X4", 2), ("BETADINE SOLUTION 15 ML", 2)],
        notes="Penjualan retail apotek",
    )
    create_seed_sale(
        inv_no="INV-202612-008",
        sale_date=today - timedelta(days=4),
        customer_type="MITRA",
        partner_idx=1,  # Apotek Sehat Sentosa - Due in 26 days
        payment_scheme="CICIL",
        payment_method="Transfer",
        items_spec=[("AMOXICILLIN 500 MG KAPL 10X10 RAM", 14), ("METFORMIN 500 MG TAB 20X10 HJ", 12)],
        discount=25000,
        paid_ratio=0.4,
        due_date=today + timedelta(days=26),
        notes="Cicilan akhir tahun",
    )
    create_seed_sale(
        inv_no="INV-202612-009",
        sale_date=today - timedelta(days=1),
        customer_type="UMUM",
        partner_idx=None,
        payment_scheme="CASH",
        payment_method="Cash",
        items_spec=[("IBUPROFEN 400 MG TAB 10X10", 2), ("BENEURON 10X10 TAB", 2)],
        notes="Pasien walk-in",
    )
    create_seed_sale(
        inv_no="INV-202612-010",
        sale_date=today,
        customer_type="UMUM",
        partner_idx=None,
        payment_scheme="CASH",
        payment_method="Transfer",
        items_spec=[("OMEPRAZOLE 20 MG KAPS 10X10", 2), ("PARACETAMOL 500 MG KAPL 10X10 SLS", 4)],
        notes="Pembelian resep umum",
    )

    db.commit()
    return True
