from datetime import date, datetime
from sqlalchemy import (
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from app.database import Base


class Medicine(Base):
    """Master data obat & stok saat ini."""

    __tablename__ = "medicines"

    id = Column(Integer, primary_key=True, index=True)
    sku = Column(String(50), unique=True, nullable=False, index=True)
    name = Column(String(200), nullable=False, index=True)
    category = Column(String(100), nullable=False)
    unit = Column(String(50), nullable=False)
    cost_price = Column(Float, nullable=False, default=0.0)
    retail_price = Column(Float, nullable=False, default=0.0)
    wholesale_price = Column(Float, nullable=False, default=0.0)
    stock = Column(Integer, nullable=False, default=0)
    min_stock = Column(Integer, nullable=False, default=10)
    batch_number = Column(String(100), nullable=False)
    expiry_date = Column(Date, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    movements = relationship("StockMovement", back_populates="medicine", cascade="all, delete-orphan")
    sale_items = relationship("SaleItem", back_populates="medicine")
    purchase_items = relationship("PurchaseItem", back_populates="medicine")
    partner_prices = relationship("PartnerMedicinePrice", back_populates="medicine", cascade="all, delete-orphan")


class StockMovement(Base):
    """Log riwayat keluar-masuk stok untuk audit."""

    __tablename__ = "stock_movements"

    id = Column(Integer, primary_key=True, index=True)
    medicine_id = Column(Integer, ForeignKey("medicines.id", ondelete="CASCADE"), nullable=False, index=True)
    movement_type = Column(String(20), nullable=False)  # IN, OUT, ADJUSTMENT
    quantity = Column(Integer, nullable=False)
    stock_before = Column(Integer, nullable=False)
    stock_after = Column(Integer, nullable=False)
    reference_type = Column(String(30), nullable=False)  # SALE, PURCHASE, INITIAL, ADJUSTMENT
    reference_code = Column(String(100), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    medicine = relationship("Medicine", back_populates="movements")


class Partner(Base):
    """Database mitra B2B (Dokter & Apotek)."""

    __tablename__ = "partners"

    id = Column(Integer, primary_key=True, index=True)
    partner_type = Column(String(20), nullable=False)  # DOKTER, APOTEK
    name = Column(String(200), nullable=False, index=True)
    pic_name = Column(String(150), nullable=False)
    address = Column(Text, nullable=False)
    phone = Column(String(50), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    sales = relationship("Sale", back_populates="partner")
    custom_prices = relationship("PartnerMedicinePrice", back_populates="partner", cascade="all, delete-orphan")


class PartnerMedicinePrice(Base):
    """Harga jual khusus per mitra (Dokter/Apotek) untuk masing-masing obat."""

    __tablename__ = "partner_medicine_prices"
    __table_args__ = (UniqueConstraint("partner_id", "medicine_id", name="uq_partner_medicine"),)

    id = Column(Integer, primary_key=True, index=True)
    partner_id = Column(Integer, ForeignKey("partners.id", ondelete="CASCADE"), nullable=False, index=True)
    medicine_id = Column(Integer, ForeignKey("medicines.id", ondelete="CASCADE"), nullable=False, index=True)
    custom_price = Column(Float, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    partner = relationship("Partner", back_populates="custom_prices")
    medicine = relationship("Medicine", back_populates="partner_prices")


class Sale(Base):
    """Transaksi penjualan (Pasien Umum & Mitra Dokter/Apotek)."""

    __tablename__ = "sales"

    id = Column(Integer, primary_key=True, index=True)
    invoice_number = Column(String(60), unique=True, nullable=False, index=True)
    sale_date = Column(Date, nullable=False, index=True)
    customer_type = Column(String(20), nullable=False)  # UMUM, MITRA
    partner_id = Column(Integer, ForeignKey("partners.id", ondelete="SET NULL"), nullable=True, index=True)
    payment_scheme = Column(String(20), nullable=False)  # CASH, CREDIT, CICIL
    payment_method = Column(String(30), nullable=False)  # Cash, Transfer, QRIS
    subtotal = Column(Float, nullable=False, default=0.0)
    discount = Column(Float, nullable=False, default=0.0)
    total_amount = Column(Float, nullable=False, default=0.0)
    paid_amount = Column(Float, nullable=False, default=0.0)
    remaining_amount = Column(Float, nullable=False, default=0.0)
    due_date = Column(Date, nullable=True, index=True)
    status = Column(String(30), nullable=False)  # LUNAS, CICIL, BELUM_LUNAS, JATUH_TEMPO
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    partner = relationship("Partner", back_populates="sales")
    items = relationship("SaleItem", back_populates="sale", cascade="all, delete-orphan")
    installments = relationship("InstallmentPayment", back_populates="sale", cascade="all, delete-orphan")


class SaleItem(Base):
    """Detail item obat dalam satu nota penjualan."""

    __tablename__ = "sale_items"

    id = Column(Integer, primary_key=True, index=True)
    sale_id = Column(Integer, ForeignKey("sales.id", ondelete="CASCADE"), nullable=False, index=True)
    medicine_id = Column(Integer, ForeignKey("medicines.id", ondelete="RESTRICT"), nullable=False, index=True)
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Float, nullable=False)
    cost_price = Column(Float, nullable=False)
    subtotal = Column(Float, nullable=False)

    sale = relationship("Sale", back_populates="items")
    medicine = relationship("Medicine", back_populates="sale_items")


class InstallmentPayment(Base):
    """Riwayat pembayaran cicilan / pelunasan piutang."""

    __tablename__ = "installment_payments"

    id = Column(Integer, primary_key=True, index=True)
    sale_id = Column(Integer, ForeignKey("sales.id", ondelete="CASCADE"), nullable=False, index=True)
    payment_date = Column(Date, nullable=False)
    amount = Column(Float, nullable=False)
    payment_method = Column(String(30), nullable=False)  # Cash, Transfer, QRIS
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    sale = relationship("Sale", back_populates="installments")


class Purchase(Base):
    """Transaksi pembelian obat (restock dari supplier)."""

    __tablename__ = "purchases"

    id = Column(Integer, primary_key=True, index=True)
    supplier_name = Column(String(200), nullable=False)
    supplier_invoice = Column(String(100), nullable=False, index=True)
    purchase_date = Column(Date, nullable=False, index=True)
    total_amount = Column(Float, nullable=False, default=0.0)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    items = relationship("PurchaseItem", back_populates="purchase", cascade="all, delete-orphan")


class PurchaseItem(Base):
    """Detail item obat pada transaksi pembelian."""

    __tablename__ = "purchase_items"

    id = Column(Integer, primary_key=True, index=True)
    purchase_id = Column(Integer, ForeignKey("purchases.id", ondelete="CASCADE"), nullable=False, index=True)
    medicine_id = Column(Integer, ForeignKey("medicines.id", ondelete="RESTRICT"), nullable=False, index=True)
    quantity = Column(Integer, nullable=False)
    buy_price = Column(Float, nullable=False)
    subtotal = Column(Float, nullable=False)
    batch_number = Column(String(100), nullable=False)
    expiry_date = Column(Date, nullable=False)

    purchase = relationship("Purchase", back_populates="items")
    medicine = relationship("Medicine", back_populates="purchase_items")
