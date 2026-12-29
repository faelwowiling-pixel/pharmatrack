from datetime import date, datetime
from typing import List, Optional
from pydantic import BaseModel, Field, field_validator


class MedicineBase(BaseModel):
    sku: str = Field(..., min_length=2, max_length=50)
    name: str = Field(..., min_length=2, max_length=200)
    category: str = Field(..., min_length=2, max_length=100)
    unit: str = Field(..., min_length=1, max_length=50)
    cost_price: float = Field(..., ge=0)
    retail_price: float = Field(..., ge=0)
    wholesale_price: float = Field(..., ge=0)
    stock: int = Field(..., ge=0)
    min_stock: int = Field(..., ge=0)
    batch_number: str = Field(..., min_length=1, max_length=100)
    expiry_date: date


class MedicineCreate(MedicineBase):
    retail_price: Optional[float] = Field(None, ge=0)
    wholesale_price: Optional[float] = Field(None, ge=0)


class MedicineUpdate(BaseModel):
    sku: Optional[str] = Field(None, min_length=2, max_length=50)
    name: Optional[str] = Field(None, min_length=2, max_length=200)
    category: Optional[str] = Field(None, min_length=2, max_length=100)
    unit: Optional[str] = Field(None, min_length=1, max_length=50)
    cost_price: Optional[float] = Field(None, ge=0)
    retail_price: Optional[float] = Field(None, ge=0)
    wholesale_price: Optional[float] = Field(None, ge=0)
    stock: Optional[int] = Field(None, ge=0)
    min_stock: Optional[int] = Field(None, ge=0)
    batch_number: Optional[str] = Field(None, min_length=1, max_length=100)
    expiry_date: Optional[date] = None
    adjustment_notes: Optional[str] = None


class MedicineOut(MedicineBase):
    id: int
    status: str
    is_expiring_soon: bool
    is_expired: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class PartnerBase(BaseModel):
    partner_type: str = Field(..., pattern="^(DOKTER|APOTEK)$")
    name: str = Field(..., min_length=2, max_length=200)
    pic_name: str = Field(..., min_length=2, max_length=150)
    address: str = Field(..., min_length=3)
    phone: str = Field(..., min_length=5, max_length=50)


class PartnerCreate(PartnerBase):
    pass


class PartnerUpdate(BaseModel):
    partner_type: Optional[str] = Field(None, pattern="^(DOKTER|APOTEK)$")
    name: Optional[str] = Field(None, min_length=2, max_length=200)
    pic_name: Optional[str] = Field(None, min_length=2, max_length=150)
    address: Optional[str] = Field(None, min_length=3)
    phone: Optional[str] = Field(None, min_length=5, max_length=50)


class PartnerMedicinePriceUpsert(BaseModel):
    medicine_id: int
    custom_price: Optional[float] = Field(None, ge=0)


class PartnerMedicinePriceBulkUpdate(BaseModel):
    prices: List[PartnerMedicinePriceUpsert]


class PartnerNewMedicinePriceCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=200)
    sku: Optional[str] = Field(None, max_length=50)
    category: str = Field(default="Lainnya", min_length=2, max_length=100)
    unit: str = Field(default="Box", min_length=1, max_length=50)
    cost_price: float = Field(..., ge=0)
    retail_price: Optional[float] = Field(None, ge=0)
    wholesale_price: Optional[float] = Field(None, ge=0)
    custom_price: Optional[float] = Field(None, ge=0)
    stock: int = Field(default=0, ge=0)
    min_stock: int = Field(default=10, ge=0)
    batch_number: Optional[str] = Field(None, max_length=100)
    expiry_date: Optional[date] = None


class SaleItemCreate(BaseModel):
    medicine_id: int
    quantity: int = Field(..., gt=0)
    unit_price: Optional[float] = Field(None, ge=0)


class SaleCreate(BaseModel):
    sale_date: date = Field(default_factory=date.today)
    customer_type: str = Field(..., pattern="^(UMUM|MITRA)$")
    partner_id: Optional[int] = None
    payment_scheme: str = Field(..., pattern="^(CASH|CREDIT|CICIL)$")
    payment_method: str = Field(default="Cash", pattern="^(Cash|Transfer|QRIS)$")
    discount: float = Field(default=0.0, ge=0)
    dp_amount: float = Field(default=0.0, ge=0)
    due_date: Optional[date] = None
    notes: Optional[str] = None
    items: List[SaleItemCreate] = Field(..., min_length=1)

    @field_validator("partner_id")
    @classmethod
    def check_partner_for_mitra(cls, v, info):
        if info.data.get("customer_type") == "MITRA" and not v:
            raise ValueError("Mitra Dokter/Apotek wajib dipilih untuk pelanggan B2B.")
        return v


class InstallmentCreate(BaseModel):
    payment_date: date = Field(default_factory=date.today)
    amount: float = Field(..., gt=0)
    payment_method: str = Field(..., pattern="^(Cash|Transfer|QRIS)$")
    notes: Optional[str] = None


class PurchaseItemCreate(BaseModel):
    medicine_id: int
    quantity: int = Field(..., gt=0)
    buy_price: float = Field(..., ge=0)
    batch_number: str = Field(..., min_length=1, max_length=100)
    expiry_date: date


class PurchaseCreate(BaseModel):
    supplier_name: str = Field(..., min_length=2, max_length=200)
    supplier_invoice: str = Field(..., min_length=2, max_length=100)
    purchase_date: date = Field(default_factory=date.today)
    notes: Optional[str] = None
    items: List[PurchaseItemCreate] = Field(..., min_length=1)
