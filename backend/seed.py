"""Idempotent automatic seeder for the demo Kopi Senja account and 15 coffee shop SKUs."""

from __future__ import annotations

from sqlalchemy import func
from sqlalchemy.orm import Session

from auth import hash_password
from models import SKU, User

DEMO_EMAIL = "demo@babari.id"
DEMO_PASSWORD = "demo123"

DEMO_SKUS: list[dict] = [
    {
        "sku_code": "KOP-01",
        "name": "Kopi Susu 1L",
        "hpp": 45000.0,
        "previous_hpp": 45000.0,
        "selling_price": 65000.0,
        "admin_fee_pct": 6.0,
        "stock": 40,
        "days_unsold": 1,
        "is_bundled": False,
        "bundle_price": None,
        "supplier_name": "Roastery Senja Internal",
    },
    {
        "sku_code": "SRP-02",
        "name": "Sirup Karamel 500ml",
        "hpp": 35000.0,
        "previous_hpp": 35000.0,
        "selling_price": 55000.0,
        "admin_fee_pct": 6.0,
        "stock": 85,
        "days_unsold": 25,
        "is_bundled": False,
        "bundle_price": None,
        "supplier_name": "PT Rasa Manis Nusantara",
    },
    {
        "sku_code": "BJK-03",
        "name": "Biji Kopi Arabika 1kg",
        "hpp": 160000.0,
        "previous_hpp": 139000.0,
        "selling_price": 185000.0,
        "admin_fee_pct": 6.0,
        "stock": 20,
        "days_unsold": 3,
        "is_bundled": False,
        "bundle_price": None,
        "supplier_name": "@SupplierKopiNusantara",
    },
    {
        "sku_code": "SUS-04",
        "name": "Susu UHT Plain 1L",
        "hpp": 15500.0,
        "previous_hpp": 15500.0,
        "selling_price": 21000.0,
        "admin_fee_pct": 6.0,
        "stock": 64,
        "days_unsold": 2,
        "is_bundled": False,
        "bundle_price": None,
        "supplier_name": "CV Dairy Segar",
    },
    {
        "sku_code": "OAT-05",
        "name": "Oat Milk Barista 1L",
        "hpp": 38000.0,
        "previous_hpp": 34000.0,
        "selling_price": 46000.0,
        "admin_fee_pct": 6.0,
        "stock": 30,
        "days_unsold": 4,
        "is_bundled": False,
        "bundle_price": None,
        "supplier_name": "PT PlantBased Indo",
    },
    {
        "sku_code": "GUL-06",
        "name": "Gula Aren Cair 1L",
        "hpp": 24000.0,
        "previous_hpp": 24000.0,
        "selling_price": 36000.0,
        "admin_fee_pct": 6.0,
        "stock": 45,
        "days_unsold": 3,
        "is_bundled": False,
        "bundle_price": None,
        "supplier_name": "Koperasi Aren Banten",
    },
    {
        "sku_code": "ESP-07",
        "name": "Espresso Blend House 1kg",
        "hpp": 120000.0,
        "previous_hpp": 120000.0,
        "selling_price": 165000.0,
        "admin_fee_pct": 6.0,
        "stock": 25,
        "days_unsold": 2,
        "is_bundled": False,
        "bundle_price": None,
        "supplier_name": "@SupplierKopiNusantara",
    },
    {
        "sku_code": "RBT-08",
        "name": "Biji Kopi Robusta Lampung 1kg",
        "hpp": 98000.0,
        "previous_hpp": 85000.0,
        "selling_price": 115000.0,
        "admin_fee_pct": 6.0,
        "stock": 18,
        "days_unsold": 5,
        "is_bundled": False,
        "bundle_price": None,
        "supplier_name": "@SupplierKopiNusantara",
    },
    {
        "sku_code": "SRP-09",
        "name": "Sirup Hazelnut 500ml",
        "hpp": 35000.0,
        "previous_hpp": 35000.0,
        "selling_price": 55000.0,
        "admin_fee_pct": 6.0,
        "stock": 20,
        "days_unsold": 23,
        "is_bundled": False,
        "bundle_price": None,
        "supplier_name": "PT Rasa Manis Nusantara",
    },
    {
        "sku_code": "COK-10",
        "name": "Bubuk Cokelat Dark 1kg",
        "hpp": 68000.0,
        "previous_hpp": 68000.0,
        "selling_price": 95000.0,
        "admin_fee_pct": 6.0,
        "stock": 22,
        "days_unsold": 6,
        "is_bundled": False,
        "bundle_price": None,
        "supplier_name": "CV Kakao Prima",
    },
    {
        "sku_code": "TCH-11",
        "name": "Bubuk Matcha Uji 500g",
        "hpp": 57500.0,
        "previous_hpp": 57500.0,
        "selling_price": 85000.0,
        "admin_fee_pct": 6.0,
        "stock": 10,
        "days_unsold": 28,
        "is_bundled": False,
        "bundle_price": None,
        "supplier_name": "PT Teh Hijau Nusantara",
    },
    {
        "sku_code": "AMN-12",
        "name": "Americano Botol 500ml",
        "hpp": 14000.0,
        "previous_hpp": 14000.0,
        "selling_price": 25000.0,
        "admin_fee_pct": 6.0,
        "stock": 50,
        "days_unsold": 1,
        "is_bundled": False,
        "bundle_price": None,
        "supplier_name": "Roastery Senja Internal",
    },
    {
        "sku_code": "MCH-13",
        "name": "Iced Matcha Latte 500ml",
        "hpp": 22000.0,
        "previous_hpp": 22000.0,
        "selling_price": 35000.0,
        "admin_fee_pct": 6.0,
        "stock": 35,
        "days_unsold": 2,
        "is_bundled": False,
        "bundle_price": None,
        "supplier_name": "Roastery Senja Internal",
    },
    {
        "sku_code": "CRS-14",
        "name": "Butter Croissant (Pack 4 pcs)",
        "hpp": 42000.0,
        "previous_hpp": 40000.0,
        "selling_price": 58000.0,
        "admin_fee_pct": 6.0,
        "stock": 16,
        "days_unsold": 1,
        "is_bundled": False,
        "bundle_price": None,
        "supplier_name": "Bakery Artisan Jakarta",
    },
    {
        "sku_code": "CUP-15",
        "name": "Cup & Lid 16oz (Pack 50 pcs)",
        "hpp": 32000.0,
        "previous_hpp": 32000.0,
        "selling_price": 45000.0,
        "admin_fee_pct": 6.0,
        "stock": 40,
        "days_unsold": 7,
        "is_bundled": False,
        "bundle_price": None,
        "supplier_name": "PT Kemasan Lestari",
    },
]


def seed_demo_data(db: Session) -> None:
    """Ensure the demo Kopi Senja account and its 15 coffee shop SKUs exist."""
    demo_user = db.query(User).filter(User.email == DEMO_EMAIL).first()
    if demo_user is None:
        demo_user = User(
            name="Owner Kopi Senja",
            email=DEMO_EMAIL,
            password_hash=hash_password(DEMO_PASSWORD),
            store_name="Kopi Senja",
            min_margin_pct=15.0,
            deadstock_days=20,
        )
        db.add(demo_user)
        db.commit()
        db.refresh(demo_user)

    existing_sku_count = (
        db.query(func.count(SKU.id))
        .filter(SKU.user_id == demo_user.id)
        .scalar()
        or 0
    )

    if existing_sku_count == 0:
        for item in DEMO_SKUS:
            db.add(SKU(user_id=demo_user.id, **item))
        db.commit()
