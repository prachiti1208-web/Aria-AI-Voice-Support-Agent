
from database import engine, SessionLocal, Base
from models import Order

# Create database tables
Base.metadata.create_all(bind=engine)

db = SessionLocal()

sample_orders = [
    {
        "order_id": "ORD-101",
        "customer_name": "Priya Sharma",
        "phone_last4": "4321",
        "product": "Vitamin C Serum 30ml",
        "amount": 699,
        "payment_method": "Prepaid",
        "status": "Out for Delivery",
        "courier": "BlueDart",
        "tracking_id": "BD-982103",
        "expected_delivery": "Today by 6 PM"
    },
    {
        "order_id": "ORD-102",
        "customer_name": "Rahul Verma",
        "phone_last4": "8890",
        "product": "Hydrating Sunscreen SPF50",
        "amount": 499,
        "payment_method": "Prepaid",
        "status": "Delivered",
        "courier": "Delhivery",
        "tracking_id": "DL-441029",
        "expected_delivery": "Delivered 14 days ago"
    },
    {
        "order_id": "ORD-103",
        "customer_name": "Ananya Patel",
        "phone_last4": "1177",
        "product": "Green Tea Face Wash + Toner",
        "amount": 850,
        "payment_method": "COD",
        "status": "Processing",
        "courier": None,
        "tracking_id": None,
        "expected_delivery": "Ordered 3 hours ago"
    },
    {
        "order_id": "ORD-104",
        "customer_name": "Karan Mehta",
        "phone_last4": "5602",
        "product": "Night Repair Cream",
        "amount": 1250,
        "payment_method": "Prepaid",
        "status": "Delivered",
        "courier": "BlueDart",
        "tracking_id": "BD-982377",
        "expected_delivery": "Delivered 3 days ago"
    },
    {
        "order_id": "ORD-105",
        "customer_name": "Sneha Iyer",
        "phone_last4": "7345",
        "product": "Skincare Gift Box",
        "amount": 2799,
        "payment_method": "Prepaid",
        "status": "Shipped",
        "courier": "Delhivery",
        "tracking_id": "DL-441506",
        "expected_delivery": "In 2 days"
    },
    {
        "order_id": "ORD-106",
        "customer_name": "Imran Khan",
        "phone_last4": "2468",
        "product": "Rose Toner (glass bottle)",
        "amount": 450,
        "payment_method": "COD",
        "status": "Delivered",
        "courier": "BlueDart",
        "tracking_id": "BD-982410",
        "expected_delivery": "Delivered yesterday"
    }
]

try:
    for order_data in sample_orders:
        existing = db.query(Order).filter_by(
            order_id=order_data["order_id"]
        ).first()

        if existing:
            for key, value in order_data.items():
                setattr(existing, key, value)
        else:
            db.add(Order(**order_data))

    db.commit()

    print("Database initialized successfully!")
    print("All six sample orders have been reset.")

finally:
    db.close()
