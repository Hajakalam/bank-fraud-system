from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from api.routes import transactions, users, fraud, analytics
from services.database import engine, Base
import uvicorn

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield

app = FastAPI(
    title="FraudGuard API",
    description="Real-time Banking Fraud Detection System",
    version="1.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(transactions.router, prefix="/api/transactions", tags=["Transactions"])
app.include_router(users.router,        prefix="/api/users",        tags=["Users"])
app.include_router(fraud.router,        prefix="/api/fraud",        tags=["Fraud"])
app.include_router(analytics.router,    prefix="/api/analytics",    tags=["Analytics"])

@app.get("/health")
def health_check():
    return {"status": "healthy", "service": "FraudGuard API"}

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
