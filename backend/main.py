from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.api.contacts import router as contacts_router

app = FastAPI(
    title="CRM Dialer API",
    description="API для системы управления контактами и звонками",
    version="0.1.0"
)

# CORS middleware для работы с фронтендом
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "http://frontend:80",
        "http://localhost",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Подключение роутеров
app.include_router(contacts_router)


@app.get("/")
async def root():
    return {"message": "CRM Dialer API", "version": "0.1.0"}


@app.get("/health")
async def health():
    return {"status": "ok"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
