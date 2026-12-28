from app.routes.orders import router as orders_router
from database import Base, engine

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routes.calls import router as calls_router

app = FastAPI(
    title="Aria - AI Voice Support Agent",
    description="Backend API for Aura Skincare customer support",
    version="1.0.0"
)

# Allow the React frontend to communicate with FastAPI
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://aria-ai-voice-support-agent.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

Base.metadata.create_all(bind=engine)

app.include_router(orders_router)

app.include_router(calls_router)
@app.get("/")
def home():
    return {
        "message": "Aria AI Voice Support Agent is running!",
        "brand": "Aura Skincare",
        "status": "online"
    }

@app.get("/health")
def health_check():
    return {"status": "healthy"}
