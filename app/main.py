from datetime import date, datetime, timedelta
from pathlib import Path
import re
import threading
from typing import Optional
from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.database import Base, DATABASE_URL, DB_PATH, SessionLocal, engine, get_db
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
from app.schemas import (
    InstallmentCreate,
    MedicineCreate,
    MedicineUpdate,
    PartnerCreate,
    PartnerMedicinePriceBulkUpdate,
    PartnerNewMedicinePriceCreate,
    PartnerUpdate,
    PurchaseCreate,
    SaleCreate,
)
from app.seed import seed_database

BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = BASE_DIR / "static"

app = FastAPI(title="PharmaTrack API", version="1.0.0")

RETAIL_MARKUP_RATE = 0.30     # +30% dari harga beli untuk Pasien / Umum
WHOLESALE_MARKUP_RATE = 0.25  # +25% dari harga beli untuk Dokter / Grosir


def compute_default_prices(cost_price: float) -> tuple[float, float]:
    retail = float(round(cost_price * (1.0 + RETAIL_MARKUP_RATE)))
    wholesale = float(round(cost_price * (1.0 + WHOLESALE_MARKUP_RATE)))
    return retail, wholesale

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


_db_init_lock = threading.Lock()
_db_initialized = False


def ensure_db_initialized():
    """Thread-safe, idempotent DB init & seeding (supports serverless cold starts)."""
    global _db_initialized
    if _db_initialized and (not DATABASE_URL.startswith("sqlite") or DB_PATH.exists()):
        return
    with _db_init_lock:
        if _db_initialized and (not DATABASE_URL.startswith("sqlite") or DB_PATH.exists()):
            return
        Base.metadata.create_all(bind=engine)
        db = SessionLocal()
        try:
            seed_database(db, force=False)
        finally:
            db.close()
        _db_initialized = True


@app.on_event("startup")
def on_startup():
    """Initialize database tables and seed realistic Indonesian data if empty."""
    ensure_db_initialized()


@app.middleware("http")
async def init_db_middleware(request: Request, call_next):
    ensure_db_initialized()
    return await call_next(request)


def compute_medicine_meta(med: Medicine) -> dict:
    today = date.today()
    days_to_expiry = (med.expiry_date - today).days
    is_expired = days_to_expiry < 0
    is_expiring_soon = 0 <= days_to_expiry <= 90

    if is_expired:
        status = "Expired"
    elif med.stock <= 0:
        status = "Habis"
    elif med.stock <= med.min_stock:
        status = "Menipis"
    else:
        status = "Aman"

    return {
        "id": med.id,
        "sku": med.sku,
        "name": med.name,
        "category": med.category,
        "unit": med.unit,
        "cost_price": med.cost_price,
        "retail_price": med.retail_price,
        "wholesale_price": med.wholesale_price,
        "stock": med.stock,
        "min_stock": med.min_stock,
        "batch_number": med.batch_number,
        "expiry_date": med.expiry_date.isoformat(),
        "days_to_expiry": days_to_expiry,
        "is_expired": is_expired,
        "is_expiring_soon": is_expiring_soon,
        "status": status,
        "created_at": med.created_at.isoformat(),
        "updated_at": med.updated_at.isoformat(),
    }


def compute_sale_status(sale: Sale) -> str:
    if sale.remaining_amount <= 0.01:
        return "LUNAS"
    today = date.today()
    if sale.due_date and sale.due_date < today:
        return "JATUH_TEMPO"
    if sale.paid_amount > 0:
        return "CICIL"
    return "BELUM_LUNAS"


def serialize_sale(sale: Sale, include_details: bool = False) -> dict:
    dynamic_status = compute_sale_status(sale)
    data = {
        "id": sale.id,
        "invoice_number": sale.invoice_number,
        "sale_date": sale.sale_date.isoformat(),
        "customer_type": sale.customer_type,
        "partner_id": sale.partner_id,
        "partner_name": sale.partner.name if sale.partner else "Pasien / Umum",
        "partner_type": sale.partner.partner_type if sale.partner else None,
        "payment_scheme": sale.payment_scheme,
        "payment_method": sale.payment_method,
        "subtotal": sale.subtotal,
        "discount": sale.discount,
        "total_amount": sale.total_amount,
        "paid_amount": sale.paid_amount,
        "remaining_amount": round(max(0.0, sale.remaining_amount), 2),
        "due_date": sale.due_date.isoformat() if sale.due_date else None,
        "status": dynamic_status,
        "notes": sale.notes,
        "created_at": sale.created_at.isoformat(),
    }
    if include_details:
        data["partner"] = (
            {
                "id": sale.partner.id,
                "partner_type": sale.partner.partner_type,
                "name": sale.partner.name,
                "pic_name": sale.partner.pic_name,
                "address": sale.partner.address,
                "phone": sale.partner.phone,
            }
            if sale.partner
            else None
        )
        data["items"] = [
            {
                "id": item.id,
                "medicine_id": item.medicine_id,
                "medicine_sku": item.medicine.sku if item.medicine else "",
                "medicine_name": item.medicine.name if item.medicine else "",
                "unit": item.medicine.unit if item.medicine else "",
                "quantity": item.quantity,
                "unit_price": item.unit_price,
                "cost_price": item.cost_price,
                "subtotal": item.subtotal,
            }
            for item in sale.items
        ]
        data["installments"] = [
            {
                "id": p.id,
                "payment_date": p.payment_date.isoformat(),
                "amount": p.amount,
                "payment_method": p.payment_method,
                "notes": p.notes,
                "created_at": p.created_at.isoformat(),
            }
            for p in sorted(sale.installments, key=lambda x: (x.payment_date, x.id))
        ]
    return data


def generate_invoice_number(db: Session, sale_date: date) -> str:
    prefix = f"INV-{sale_date.strftime('%Y%m')}-"
    existing = (
        db.query(Sale.invoice_number)
        .filter(Sale.invoice_number.like(f"{prefix}%"))
        .order_by(Sale.id.desc())
        .all()
    )
    max_seq = 0
    for (inv,) in existing:
        try:
            seq = int(inv.split("-")[-1])
            if seq > max_seq:
                max_seq = seq
        except ValueError:
            continue
    return f"{prefix}{max_seq + 1:03d}"


# ==========================================
# DASHBOARD ENDPOINT
# ==========================================
@app.get("/api/dashboard")
def get_dashboard(
    trend_mode: str = Query("monthly", pattern="^(monthly|weekly)$"),
    db: Session = Depends(get_db),
):
    today = date.today()
    first_of_month = today.replace(day=1)

    medicines = db.query(Medicine).all()
    total_sku = len(medicines)
    total_units = sum(m.stock for m in medicines)
    low_stock_items = [compute_medicine_meta(m) for m in medicines if m.stock <= m.min_stock]
    expiring_items = [
        compute_medicine_meta(m)
        for m in medicines
        if (m.expiry_date - today).days <= 90
    ]

    sales = db.query(Sale).options(joinedload(Sale.partner), joinedload(Sale.items)).all()
    purchases = db.query(Purchase).all()

    sales_this_month = sum(s.total_amount for s in sales if s.sale_date >= first_of_month)
    purchases_this_month = sum(p.total_amount for p in purchases if p.purchase_date >= first_of_month)
    total_active_receivables = sum(
        max(0.0, s.remaining_amount) for s in sales if compute_sale_status(s) != "LUNAS"
    )

    # Due within 7 days or overdue
    due_limit = today + timedelta(days=7)
    due_alerts = []
    for s in sales:
        status = compute_sale_status(s)
        if status != "LUNAS" and s.due_date and s.due_date <= due_limit:
            days_diff = (s.due_date - today).days
            item = serialize_sale(s)
            item["days_until_due"] = days_diff
            due_alerts.append(item)
    due_alerts.sort(key=lambda x: x["due_date"])

    # Top 5 best-selling medicines
    top_meds_rows = (
        db.query(
            Medicine.id,
            Medicine.name,
            Medicine.unit,
            func.sum(SaleItem.quantity).label("total_qty"),
            func.sum(SaleItem.subtotal).label("total_revenue"),
        )
        .join(SaleItem, SaleItem.medicine_id == Medicine.id)
        .group_by(Medicine.id)
        .order_by(func.sum(SaleItem.quantity).desc())
        .limit(5)
        .all()
    )
    top_medicines = [
        {
            "id": r.id,
            "name": r.name,
            "unit": r.unit,
            "total_qty": int(r.total_qty or 0),
            "total_revenue": float(r.total_revenue or 0),
        }
        for r in top_meds_rows
    ]

    # Trend chart (monthly last 6 months or weekly last 6 weeks)
    trend = []
    if trend_mode == "monthly":
        month_names = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]
        for i in range(5, -1, -1):
            # Calculate month offset safely
            m_total = today.year * 12 + (today.month - 1) - i
            yr = m_total // 12
            mo = (m_total % 12) + 1
            s_sum = sum(s.total_amount for s in sales if s.sale_date.year == yr and s.sale_date.month == mo)
            p_sum = sum(p.total_amount for p in purchases if p.purchase_date.year == yr and p.purchase_date.month == mo)
            trend.append(
                {
                    "label": f"{month_names[mo - 1]} {yr}",
                    "sales": s_sum,
                    "purchases": p_sum,
                }
            )
    else:
        for i in range(5, -1, -1):
            w_end = today - timedelta(days=i * 7)
            w_start = w_end - timedelta(days=6)
            s_sum = sum(s.total_amount for s in sales if w_start <= s.sale_date <= w_end)
            p_sum = sum(p.total_amount for p in purchases if w_start <= p.purchase_date <= w_end)
            trend.append(
                {
                    "label": f"{w_start.strftime('%d/%m')} - {w_end.strftime('%d/%m')}",
                    "sales": s_sum,
                    "purchases": p_sum,
                }
            )

    return {
        "kpis": {
            "total_sku": total_sku,
            "total_units": total_units,
            "low_stock_count": len(low_stock_items),
            "expiring_soon_count": len(expiring_items),
            "sales_this_month": sales_this_month,
            "purchases_this_month": purchases_this_month,
            "total_active_receivables": total_active_receivables,
        },
        "low_stock_items": low_stock_items[:8],
        "expiring_items": sorted(expiring_items, key=lambda x: x["days_to_expiry"])[:8],
        "due_alerts": due_alerts,
        "top_medicines": top_medicines,
        "trend": trend,
    }


# ==========================================
# MEDICINES & STOCK LEDGER ENDPOINTS
# ==========================================
@app.get("/api/medicines")
def list_medicines(
    q: Optional[str] = None,
    category: Optional[str] = None,
    status: Optional[str] = None,
    db: Session = Depends(get_db),
):
    query = db.query(Medicine)
    if category and category != "ALL":
        query = query.filter(Medicine.category == category)
    if q:
        like_q = f"%{q.strip()}%"
        query = query.filter(
            (Medicine.name.ilike(like_q))
            | (Medicine.sku.ilike(like_q))
            | (Medicine.batch_number.ilike(like_q))
        )
    meds = [compute_medicine_meta(m) for m in query.order_by(Medicine.name.asc()).all()]
    if status and status != "ALL":
        meds = [m for m in meds if m["status"] == status]
    return meds


@app.post("/api/medicines/recalculate-prices")
def recalculate_all_medicine_prices(db: Session = Depends(get_db)):
    meds = db.query(Medicine).all()
    for med in meds:
        retail_price, wholesale_price = compute_default_prices(med.cost_price)
        med.retail_price = retail_price
        med.wholesale_price = wholesale_price
    db.commit()
    return {
        "updated_count": len(meds),
        "message": f"Berhasil menghitung ulang harga jual (+30% Umum, +25% Dokter) untuk {len(meds)} obat.",
    }


@app.post("/api/medicines", status_code=201)
def create_medicine(payload: MedicineCreate, db: Session = Depends(get_db)):
    existing = db.query(Medicine).filter(Medicine.sku == payload.sku.strip()).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"SKU '{payload.sku}' sudah terdaftar.")

    data = payload.model_dump()
    default_retail, default_wholesale = compute_default_prices(data["cost_price"])
    if data.get("retail_price") is None:
        data["retail_price"] = default_retail
    if data.get("wholesale_price") is None:
        data["wholesale_price"] = default_wholesale

    med = Medicine(**data)
    db.add(med)
    db.flush()
    if med.stock > 0:
        db.add(
            StockMovement(
                medicine_id=med.id,
                movement_type="IN",
                quantity=med.stock,
                stock_before=0,
                stock_after=med.stock,
                reference_type="INITIAL",
                reference_code=med.sku,
                notes="Stok awal penambahan master obat",
            )
        )
    db.commit()
    db.refresh(med)
    return compute_medicine_meta(med)


@app.put("/api/medicines/{medicine_id}")
def update_medicine(medicine_id: int, payload: MedicineUpdate, db: Session = Depends(get_db)):
    med = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not med:
        raise HTTPException(status_code=404, detail="Obat tidak ditemukan.")

    data = payload.model_dump(exclude_unset=True)
    adj_notes = data.pop("adjustment_notes", None)

    if "sku" in data and data["sku"] != med.sku:
        dup = db.query(Medicine).filter(Medicine.sku == data["sku"], Medicine.id != medicine_id).first()
        if dup:
            raise HTTPException(status_code=400, detail=f"SKU '{data['sku']}' sudah digunakan obat lain.")

    old_stock = med.stock
    for k, v in data.items():
        setattr(med, k, v)

    if "stock" in data and data["stock"] != old_stock:
        diff = data["stock"] - old_stock
        db.add(
            StockMovement(
                medicine_id=med.id,
                movement_type="ADJUSTMENT",
                quantity=abs(diff),
                stock_before=old_stock,
                stock_after=data["stock"],
                reference_type="ADJUSTMENT",
                reference_code=med.sku,
                notes=adj_notes or ("Penambahan stok manual" if diff > 0 else "Pengurangan stok manual"),
            )
        )

    db.commit()
    db.refresh(med)
    return compute_medicine_meta(med)


@app.delete("/api/medicines/{medicine_id}")
def delete_medicine(medicine_id: int, db: Session = Depends(get_db)):
    med = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not med:
        raise HTTPException(status_code=404, detail="Obat tidak ditemukan.")
    used_in_sale = db.query(SaleItem).filter(SaleItem.medicine_id == medicine_id).first()
    used_in_purch = db.query(PurchaseItem).filter(PurchaseItem.medicine_id == medicine_id).first()
    if used_in_sale or used_in_purch:
        raise HTTPException(
            status_code=400,
            detail="Obat tidak dapat dihapus karena sudah memiliki riwayat transaksi penjualan/pembelian.",
        )
    db.delete(med)
    db.commit()
    return {"message": "Obat berhasil dihapus."}


@app.get("/api/stock-movements")
def list_stock_movements(
    medicine_id: Optional[int] = None,
    movement_type: Optional[str] = None,
    limit: int = Query(100, le=500),
    db: Session = Depends(get_db),
):
    query = db.query(StockMovement).options(joinedload(StockMovement.medicine))
    if medicine_id:
        query = query.filter(StockMovement.medicine_id == medicine_id)
    if movement_type and movement_type != "ALL":
        query = query.filter(StockMovement.movement_type == movement_type)
    rows = query.order_by(StockMovement.created_at.desc(), StockMovement.id.desc()).limit(limit).all()
    return [
        {
            "id": r.id,
            "medicine_id": r.medicine_id,
            "medicine_sku": r.medicine.sku if r.medicine else "",
            "medicine_name": r.medicine.name if r.medicine else "",
            "unit": r.medicine.unit if r.medicine else "",
            "movement_type": r.movement_type,
            "quantity": r.quantity,
            "stock_before": r.stock_before,
            "stock_after": r.stock_after,
            "reference_type": r.reference_type,
            "reference_code": r.reference_code,
            "notes": r.notes,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


# ==========================================
# PARTNERS (DOKTER & APOTEK) ENDPOINTS
# ==========================================
@app.get("/api/partners")
def list_partners(
    q: Optional[str] = None,
    partner_type: Optional[str] = None,
    db: Session = Depends(get_db),
):
    query = db.query(Partner).options(joinedload(Partner.sales), joinedload(Partner.custom_prices))
    if partner_type and partner_type != "ALL":
        query = query.filter(Partner.partner_type == partner_type)
    if q:
        like_q = f"%{q.strip()}%"
        query = query.filter(
            (Partner.name.ilike(like_q))
            | (Partner.pic_name.ilike(like_q))
            | (Partner.phone.ilike(like_q))
        )
    partners = query.order_by(Partner.name.asc()).all()
    result = []
    for p in partners:
        total_orders = len(p.sales)
        total_spent = sum(s.total_amount for s in p.sales)
        total_paid = sum(s.paid_amount for s in p.sales)
        total_receivable = sum(max(0.0, s.remaining_amount) for s in p.sales)
        overdue_count = sum(1 for s in p.sales if compute_sale_status(s) == "JATUH_TEMPO")
        result.append(
            {
                "id": p.id,
                "partner_type": p.partner_type,
                "name": p.name,
                "pic_name": p.pic_name,
                "address": p.address,
                "phone": p.phone,
                "total_orders": total_orders,
                "total_spent": total_spent,
                "total_paid": total_paid,
                "total_receivable": round(total_receivable, 2),
                "overdue_count": overdue_count,
                "custom_price_count": len(p.custom_prices),
                "created_at": p.created_at.isoformat(),
            }
        )
    return result


@app.post("/api/partners", status_code=201)
def create_partner(payload: PartnerCreate, db: Session = Depends(get_db)):
    partner = Partner(**payload.model_dump())
    db.add(partner)
    db.commit()
    db.refresh(partner)
    return {
        "id": partner.id,
        "partner_type": partner.partner_type,
        "name": partner.name,
        "pic_name": partner.pic_name,
        "address": partner.address,
        "phone": partner.phone,
        "total_orders": 0,
        "total_spent": 0.0,
        "total_paid": 0.0,
        "total_receivable": 0.0,
        "overdue_count": 0,
        "created_at": partner.created_at.isoformat(),
    }


@app.put("/api/partners/{partner_id}")
def update_partner(partner_id: int, payload: PartnerUpdate, db: Session = Depends(get_db)):
    partner = db.query(Partner).filter(Partner.id == partner_id).first()
    if not partner:
        raise HTTPException(status_code=404, detail="Mitra tidak ditemukan.")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(partner, k, v)
    db.commit()
    db.refresh(partner)
    return partner


@app.get("/api/partners/{partner_id}/prices")
def get_partner_prices(partner_id: int, db: Session = Depends(get_db)):
    partner = db.query(Partner).filter(Partner.id == partner_id).first()
    if not partner:
        raise HTTPException(status_code=404, detail="Mitra tidak ditemukan.")

    medicines = db.query(Medicine).order_by(Medicine.name.asc()).all()
    existing = (
        db.query(PartnerMedicinePrice)
        .filter(PartnerMedicinePrice.partner_id == partner_id)
        .all()
    )
    price_map = {row.medicine_id: row for row in existing}

    items = []
    for m in medicines:
        custom_row = price_map.get(m.id)
        items.append(
            {
                "medicine_id": m.id,
                "sku": m.sku,
                "name": m.name,
                "category": m.category,
                "unit": m.unit,
                "cost_price": m.cost_price,
                "retail_price": m.retail_price,
                "wholesale_price": m.wholesale_price,
                "custom_price": custom_row.custom_price if custom_row else None,
                "updated_at": custom_row.updated_at.isoformat() if custom_row else None,
            }
        )

    return {
        "partner": {
            "id": partner.id,
            "partner_type": partner.partner_type,
            "name": partner.name,
            "pic_name": partner.pic_name,
        },
        "items": items,
    }


@app.put("/api/partners/{partner_id}/prices")
def update_partner_prices(
    partner_id: int,
    payload: PartnerMedicinePriceBulkUpdate,
    db: Session = Depends(get_db),
):
    partner = db.query(Partner).filter(Partner.id == partner_id).first()
    if not partner:
        raise HTTPException(status_code=404, detail="Mitra tidak ditemukan.")

    med_ids = {m.id for m in db.query(Medicine.id).all()}
    existing_rows = {
        row.medicine_id: row
        for row in db.query(PartnerMedicinePrice)
        .filter(PartnerMedicinePrice.partner_id == partner_id)
        .all()
    }

    updated_count = 0
    deleted_count = 0
    for entry in payload.prices:
        if entry.medicine_id not in med_ids:
            raise HTTPException(status_code=404, detail=f"Obat ID {entry.medicine_id} tidak ditemukan.")
        existing = existing_rows.get(entry.medicine_id)
        if entry.custom_price is None:
            if existing:
                db.delete(existing)
                deleted_count += 1
        else:
            if existing:
                if existing.custom_price != entry.custom_price:
                    existing.custom_price = entry.custom_price
                    existing.updated_at = datetime.utcnow()
                    updated_count += 1
            else:
                db.add(
                    PartnerMedicinePrice(
                        partner_id=partner_id,
                        medicine_id=entry.medicine_id,
                        custom_price=entry.custom_price,
                    )
                )
                updated_count += 1

    db.commit()
    total_custom = (
        db.query(PartnerMedicinePrice)
        .filter(PartnerMedicinePrice.partner_id == partner_id)
        .count()
    )
    return {
        "message": "Daftar harga khusus mitra berhasil disimpan.",
        "updated_count": updated_count,
        "deleted_count": deleted_count,
        "custom_price_count": total_custom,
    }


@app.delete("/api/partners/{partner_id}/prices/{medicine_id}")
def delete_partner_price(partner_id: int, medicine_id: int, db: Session = Depends(get_db)):
    row = (
        db.query(PartnerMedicinePrice)
        .filter(
            PartnerMedicinePrice.partner_id == partner_id,
            PartnerMedicinePrice.medicine_id == medicine_id,
        )
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Harga khusus untuk obat ini belum diatur.")
    db.delete(row)
    db.commit()
    return {"message": "Harga khusus dihapus, kembali ke harga default."}


def generate_unique_sku(db: Session, name: str) -> str:
    letters = re.sub(r"[^A-Za-z]", "", name).upper()
    prefix = (letters[:3] or "MED")
    for seq in range(1, 10000):
        candidate = f"OBT-{prefix}-{seq:03d}"
        exists = db.query(Medicine.id).filter(Medicine.sku == candidate).first()
        if not exists:
            return candidate
    raise HTTPException(status_code=500, detail="Gagal membuat SKU otomatis unik.")


@app.post("/api/partners/{partner_id}/prices/new-medicine", status_code=201)
def create_medicine_with_partner_price(
    partner_id: int,
    payload: PartnerNewMedicinePriceCreate,
    db: Session = Depends(get_db),
):
    partner = db.query(Partner).filter(Partner.id == partner_id).first()
    if not partner:
        raise HTTPException(status_code=404, detail="Mitra tidak ditemukan.")

    if payload.sku and payload.sku.strip():
        sku = payload.sku.strip()
        if len(sku) < 2:
            raise HTTPException(status_code=400, detail="SKU minimal 2 karakter.")
        dup = db.query(Medicine).filter(Medicine.sku == sku).first()
        if dup:
            raise HTTPException(status_code=400, detail=f"SKU '{sku}' sudah terdaftar.")
    else:
        sku = generate_unique_sku(db, payload.name)

    default_retail, default_wholesale = compute_default_prices(payload.cost_price)
    wholesale_price = payload.wholesale_price if payload.wholesale_price is not None else default_wholesale
    retail_price = payload.retail_price if payload.retail_price is not None else default_retail

    batch_number = (
        payload.batch_number.strip()
        if payload.batch_number and payload.batch_number.strip()
        else f"BATCH-{date.today().strftime('%Y%m')}"
    )
    expiry_date = payload.expiry_date if payload.expiry_date else date.today() + timedelta(days=365)

    med = Medicine(
        sku=sku,
        name=payload.name.strip(),
        category=payload.category.strip(),
        unit=payload.unit.strip(),
        cost_price=payload.cost_price,
        retail_price=retail_price,
        wholesale_price=wholesale_price,
        stock=payload.stock,
        min_stock=payload.min_stock,
        batch_number=batch_number,
        expiry_date=expiry_date,
    )
    db.add(med)
    db.flush()

    if med.stock > 0:
        db.add(
            StockMovement(
                medicine_id=med.id,
                movement_type="IN",
                quantity=med.stock,
                stock_before=0,
                stock_after=med.stock,
                reference_type="INITIAL",
                reference_code=med.sku,
                notes=f"Stok awal dari daftar harga {partner.name}",
            )
        )

    custom_row = None
    if payload.custom_price is not None:
        custom_row = PartnerMedicinePrice(
            partner_id=partner_id,
            medicine_id=med.id,
            custom_price=payload.custom_price,
        )
        db.add(custom_row)

    db.commit()
    db.refresh(med)
    if custom_row is not None:
        db.refresh(custom_row)

    return {
        "medicine_id": med.id,
        "sku": med.sku,
        "name": med.name,
        "category": med.category,
        "unit": med.unit,
        "cost_price": med.cost_price,
        "retail_price": med.retail_price,
        "wholesale_price": med.wholesale_price,
        "custom_price": custom_row.custom_price if custom_row else None,
        "updated_at": custom_row.updated_at.isoformat() if custom_row else None,
    }


# ==========================================
# SALES & INSTALLMENTS ENDPOINTS
# ==========================================
@app.get("/api/sales")
def list_sales(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    customer_type: Optional[str] = None,
    payment_scheme: Optional[str] = None,
    status: Optional[str] = None,
    partner_id: Optional[int] = None,
    q: Optional[str] = None,
    db: Session = Depends(get_db),
):
    query = db.query(Sale).options(
        joinedload(Sale.partner),
        joinedload(Sale.items).joinedload(SaleItem.medicine),
        joinedload(Sale.installments),
    )
    if start_date:
        query = query.filter(Sale.sale_date >= start_date)
    if end_date:
        query = query.filter(Sale.sale_date <= end_date)
    if customer_type and customer_type != "ALL":
        query = query.filter(Sale.customer_type == customer_type)
    if payment_scheme and payment_scheme != "ALL":
        query = query.filter(Sale.payment_scheme == payment_scheme)
    if partner_id:
        query = query.filter(Sale.partner_id == partner_id)
    if q:
        like_q = f"%{q.strip()}%"
        query = query.filter(Sale.invoice_number.ilike(like_q))

    sales = query.order_by(Sale.sale_date.desc(), Sale.id.desc()).all()
    serialized = [serialize_sale(s, include_details=True) for s in sales]
    if status and status != "ALL":
        serialized = [s for s in serialized if s["status"] == status]
    return serialized


@app.get("/api/sales/{sale_id}")
def get_sale_detail(sale_id: int, db: Session = Depends(get_db)):
    sale = (
        db.query(Sale)
        .options(
            joinedload(Sale.partner),
            joinedload(Sale.items).joinedload(SaleItem.medicine),
            joinedload(Sale.installments),
        )
        .filter(Sale.id == sale_id)
        .first()
    )
    if not sale:
        raise HTTPException(status_code=404, detail="Transaksi penjualan tidak ditemukan.")
    return serialize_sale(sale, include_details=True)


@app.post("/api/sales", status_code=201)
def create_sale(payload: SaleCreate, db: Session = Depends(get_db)):
    if payload.customer_type == "UMUM" and payload.payment_scheme != "CASH":
        raise HTTPException(
            status_code=400,
            detail="Pelanggan Umum wajib menggunakan skema pembayaran CASH (Lunas).",
        )

    partner = None
    if payload.customer_type == "MITRA":
        partner = db.query(Partner).filter(Partner.id == payload.partner_id).first()
        if not partner:
            raise HTTPException(status_code=404, detail="Mitra Dokter/Apotek tidak ditemukan.")
        if payload.payment_scheme in ("CREDIT", "CICIL") and not payload.due_date:
            raise HTTPException(
                status_code=400,
                detail="Tanggal jatuh tempo wajib diisi untuk pembayaran Tempo/Cicil.",
            )

    try:
        subtotal = 0.0
        prepared_items = []
        # Aggregate quantities per medicine_id to prevent bypassing stock via duplicate rows
        requested_qty: dict[int, int] = {}
        for item in payload.items:
            requested_qty[item.medicine_id] = requested_qty.get(item.medicine_id, 0) + item.quantity

        med_map: dict[int, Medicine] = {}
        for med_id, total_qty in requested_qty.items():
            med = db.query(Medicine).filter(Medicine.id == med_id).first()
            if not med:
                raise HTTPException(status_code=404, detail=f"Obat ID {med_id} tidak ditemukan.")
            if med.expiry_date < date.today():
                raise HTTPException(
                    status_code=400,
                    detail=f"Obat '{med.name}' sudah kadaluarsa ({med.expiry_date}) dan tidak boleh dijual.",
                )
            if med.stock < total_qty:
                raise HTTPException(
                    status_code=400,
                    detail=f"Stok '{med.name}' tidak mencukupi (tersedia: {med.stock} {med.unit}, diminta: {total_qty}).",
                )
            med_map[med_id] = med

        partner_custom_prices: dict[int, float] = {}
        if partner:
            partner_custom_prices = {
                row.medicine_id: row.custom_price
                for row in db.query(PartnerMedicinePrice)
                .filter(PartnerMedicinePrice.partner_id == partner.id)
                .all()
            }

        for item in payload.items:
            med = med_map[item.medicine_id]
            if payload.customer_type == "MITRA":
                default_price = partner_custom_prices.get(med.id, med.wholesale_price)
            else:
                default_price = med.retail_price
            unit_price = item.unit_price if item.unit_price is not None else default_price
            line_sub = unit_price * item.quantity
            subtotal += line_sub
            prepared_items.append((med, item.quantity, unit_price, med.cost_price, line_sub))

        if payload.discount > subtotal:
            raise HTTPException(status_code=400, detail="Diskon tidak boleh melebihi subtotal belanja.")

        total_amount = round(subtotal - payload.discount, 2)

        if payload.payment_scheme == "CASH":
            paid_amount = total_amount
            due_date = None
        elif payload.payment_scheme == "CREDIT":
            paid_amount = 0.0
            due_date = payload.due_date
        else:  # CICIL
            if payload.dp_amount >= total_amount:
                raise HTTPException(
                    status_code=400,
                    detail="Nominal DP cicilan harus lebih kecil dari total tagihan (gunakan CASH jika lunas).",
                )
            paid_amount = round(payload.dp_amount, 2)
            due_date = payload.due_date

        remaining_amount = round(max(0.0, total_amount - paid_amount), 2)
        invoice_number = generate_invoice_number(db, payload.sale_date)

        sale = Sale(
            invoice_number=invoice_number,
            sale_date=payload.sale_date,
            customer_type=payload.customer_type,
            partner_id=partner.id if partner else None,
            payment_scheme=payload.payment_scheme,
            payment_method=payload.payment_method,
            subtotal=subtotal,
            discount=payload.discount,
            total_amount=total_amount,
            paid_amount=paid_amount,
            remaining_amount=remaining_amount,
            due_date=due_date,
            status="LUNAS",  # Updated right below
            notes=payload.notes,
        )
        sale.status = compute_sale_status(sale)
        db.add(sale)
        db.flush()

        for med, qty, unit_price, cost_price, line_sub in prepared_items:
            stock_before = med.stock
            med.stock -= qty
            db.add(
                SaleItem(
                    sale_id=sale.id,
                    medicine_id=med.id,
                    quantity=qty,
                    unit_price=unit_price,
                    cost_price=cost_price,
                    subtotal=line_sub,
                )
            )
            db.add(
                StockMovement(
                    medicine_id=med.id,
                    movement_type="OUT",
                    quantity=qty,
                    stock_before=stock_before,
                    stock_after=med.stock,
                    reference_type="SALE",
                    reference_code=invoice_number,
                    notes=f"Penjualan ke {partner.name if partner else 'Pasien/Umum'}",
                )
            )

        if paid_amount > 0:
            db.add(
                InstallmentPayment(
                    sale_id=sale.id,
                    payment_date=payload.sale_date,
                    amount=paid_amount,
                    payment_method=payload.payment_method,
                    notes="Pembayaran tunai lunas" if payload.payment_scheme == "CASH" else "DP / Uang Muka",
                )
            )

        db.commit()
        return get_sale_detail(sale.id, db)
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Gagal menyimpan transaksi: {exc}")


@app.post("/api/sales/{sale_id}/payments", status_code=201)
def add_installment_payment(sale_id: int, payload: InstallmentCreate, db: Session = Depends(get_db)):
    sale = db.query(Sale).filter(Sale.id == sale_id).first()
    if not sale:
        raise HTTPException(status_code=404, detail="Faktur penjualan tidak ditemukan.")
    if sale.remaining_amount <= 0:
        raise HTTPException(status_code=400, detail="Faktur ini sudah berstatus LUNAS.")
    if payload.amount > sale.remaining_amount + 0.01:
        raise HTTPException(
            status_code=400,
            detail=f"Nominal bayar (Rp {payload.amount:,.0f}) melebihi sisa tagihan (Rp {sale.remaining_amount:,.0f}).",
        )

    try:
        payment = InstallmentPayment(
            sale_id=sale.id,
            payment_date=payload.payment_date,
            amount=payload.amount,
            payment_method=payload.payment_method,
            notes=payload.notes,
        )
        db.add(payment)

        sale.paid_amount = round(sale.paid_amount + payload.amount, 2)
        sale.remaining_amount = round(max(0.0, sale.total_amount - sale.paid_amount), 2)
        sale.status = compute_sale_status(sale)

        db.commit()
        return get_sale_detail(sale.id, db)
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Gagal mencatat pembayaran: {exc}")


# ==========================================
# PURCHASES (RESTOCK / SUPPLIER) ENDPOINTS
# ==========================================
@app.get("/api/purchases")
def list_purchases(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    supplier: Optional[str] = None,
    db: Session = Depends(get_db),
):
    query = db.query(Purchase).options(joinedload(Purchase.items).joinedload(PurchaseItem.medicine))
    if start_date:
        query = query.filter(Purchase.purchase_date >= start_date)
    if end_date:
        query = query.filter(Purchase.purchase_date <= end_date)
    if supplier:
        like_s = f"%{supplier.strip()}%"
        query = query.filter(
            (Purchase.supplier_name.ilike(like_s)) | (Purchase.supplier_invoice.ilike(like_s))
        )
    purchases = query.order_by(Purchase.purchase_date.desc(), Purchase.id.desc()).all()
    return [
        {
            "id": p.id,
            "supplier_name": p.supplier_name,
            "supplier_invoice": p.supplier_invoice,
            "purchase_date": p.purchase_date.isoformat(),
            "total_amount": p.total_amount,
            "notes": p.notes,
            "created_at": p.created_at.isoformat(),
            "items": [
                {
                    "id": i.id,
                    "medicine_id": i.medicine_id,
                    "medicine_sku": i.medicine.sku if i.medicine else "",
                    "medicine_name": i.medicine.name if i.medicine else "",
                    "unit": i.medicine.unit if i.medicine else "",
                    "quantity": i.quantity,
                    "buy_price": i.buy_price,
                    "subtotal": i.subtotal,
                    "batch_number": i.batch_number,
                    "expiry_date": i.expiry_date.isoformat(),
                }
                for i in p.items
            ],
        }
        for p in purchases
    ]


@app.post("/api/purchases", status_code=201)
def create_purchase(payload: PurchaseCreate, db: Session = Depends(get_db)):
    try:
        total_amount = sum(item.quantity * item.buy_price for item in payload.items)
        purchase = Purchase(
            supplier_name=payload.supplier_name,
            supplier_invoice=payload.supplier_invoice,
            purchase_date=payload.purchase_date,
            total_amount=total_amount,
            notes=payload.notes,
        )
        db.add(purchase)
        db.flush()

        for item in payload.items:
            med = db.query(Medicine).filter(Medicine.id == item.medicine_id).first()
            if not med:
                raise HTTPException(status_code=404, detail=f"Obat ID {item.medicine_id} tidak ditemukan.")

            stock_before = med.stock
            med.stock += item.quantity
            med.cost_price = item.buy_price
            med.retail_price, med.wholesale_price = compute_default_prices(item.buy_price)
            med.batch_number = item.batch_number
            med.expiry_date = item.expiry_date

            db.add(
                PurchaseItem(
                    purchase_id=purchase.id,
                    medicine_id=med.id,
                    quantity=item.quantity,
                    buy_price=item.buy_price,
                    subtotal=item.quantity * item.buy_price,
                    batch_number=item.batch_number,
                    expiry_date=item.expiry_date,
                )
            )
            db.add(
                StockMovement(
                    medicine_id=med.id,
                    movement_type="IN",
                    quantity=item.quantity,
                    stock_before=stock_before,
                    stock_after=med.stock,
                    reference_type="PURCHASE",
                    reference_code=payload.supplier_invoice,
                    notes=f"Restock dari {payload.supplier_name}",
                )
            )

        db.commit()
        return {"id": purchase.id, "message": "Pembelian & restock stok berhasil disimpan."}
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Gagal menyimpan pembelian: {exc}")


# ==========================================
# REPORTS & RECAP ENDPOINT
# ==========================================
@app.get("/api/reports/summary")
def get_reports_summary(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    customer_type: Optional[str] = None,
    payment_scheme: Optional[str] = None,
    supplier: Optional[str] = None,
    db: Session = Depends(get_db),
):
    sales_q = db.query(Sale).options(joinedload(Sale.partner), joinedload(Sale.items).joinedload(SaleItem.medicine))
    if start_date:
        sales_q = sales_q.filter(Sale.sale_date >= start_date)
    if end_date:
        sales_q = sales_q.filter(Sale.sale_date <= end_date)
    if customer_type and customer_type != "ALL":
        sales_q = sales_q.filter(Sale.customer_type == customer_type)
    if payment_scheme and payment_scheme != "ALL":
        sales_q = sales_q.filter(Sale.payment_scheme == payment_scheme)
    sales = sales_q.order_by(Sale.sale_date.desc(), Sale.id.desc()).all()

    purch_q = db.query(Purchase).options(joinedload(Purchase.items).joinedload(PurchaseItem.medicine))
    if start_date:
        purch_q = purch_q.filter(Purchase.purchase_date >= start_date)
    if end_date:
        purch_q = purch_q.filter(Purchase.purchase_date <= end_date)
    if supplier:
        like_s = f"%{supplier.strip()}%"
        purch_q = purch_q.filter(Purchase.supplier_name.ilike(like_s))
    purchases = purch_q.order_by(Purchase.purchase_date.desc(), Purchase.id.desc()).all()

    # Sales metrics
    total_omzet = sum(s.total_amount for s in sales)
    total_terbayar = sum(s.paid_amount for s in sales)
    total_piutang = sum(max(0.0, s.remaining_amount) for s in sales)
    total_hpp = sum(item.cost_price * item.quantity for s in sales for item in s.items)
    total_laba_kotor = total_omzet - total_hpp

    # Cash-in from InstallmentPayment within date range
    pay_q = db.query(InstallmentPayment)
    if start_date:
        pay_q = pay_q.filter(InstallmentPayment.payment_date >= start_date)
    if end_date:
        pay_q = pay_q.filter(InstallmentPayment.payment_date <= end_date)
    cash_in = sum(p.amount for p in pay_q.all())

    # Stock movement recap within date range
    mov_q = db.query(StockMovement)
    if start_date:
        mov_q = mov_q.filter(func.date(StockMovement.created_at) >= start_date)
    if end_date:
        mov_q = mov_q.filter(func.date(StockMovement.created_at) <= end_date)
    movements = mov_q.all()
    units_in = sum(m.quantity for m in movements if m.movement_type == "IN")
    units_out = sum(m.quantity for m in movements if m.movement_type == "OUT")

    # Outstanding receivables list (unpaid across all time or filtered)
    all_unpaid = (
        db.query(Sale)
        .options(joinedload(Sale.partner))
        .filter(Sale.remaining_amount > 0)
        .order_by(Sale.due_date.asc())
        .all()
    )

    return {
        "sales_summary": {
            "count": len(sales),
            "total_omzet": total_omzet,
            "total_terbayar": total_terbayar,
            "total_piutang": total_piutang,
            "total_hpp": total_hpp,
            "total_laba_kotor": total_laba_kotor,
        },
        "purchases_summary": {
            "count": len(purchases),
            "total_pengeluaran": sum(p.total_amount for p in purchases),
        },
        "recap": {
            "cash_in": cash_in,
            "total_piutang_beredar": sum(max(0.0, s.remaining_amount) for s in all_unpaid),
            "total_pembelian": sum(p.total_amount for p in purchases),
            "units_in": units_in,
            "units_out": units_out,
            "net_cashflow": cash_in - sum(p.total_amount for p in purchases),
        },
        "sales_rows": [serialize_sale(s, include_details=False) for s in sales],
        "purchase_rows": [
            {
                "id": p.id,
                "supplier_name": p.supplier_name,
                "supplier_invoice": p.supplier_invoice,
                "purchase_date": p.purchase_date.isoformat(),
                "total_amount": p.total_amount,
                "item_count": len(p.items),
                "total_units": sum(i.quantity for i in p.items),
            }
            for p in purchases
        ],
        "receivable_rows": [serialize_sale(s, include_details=False) for s in all_unpaid],
    }


# Serve static frontend
if STATIC_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/")
def serve_index():
    index_path = STATIC_DIR / "index.html"
    if not index_path.exists():
        return {"message": "PharmaTrack API is running. Frontend index.html not found."}
    return FileResponse(str(index_path))
