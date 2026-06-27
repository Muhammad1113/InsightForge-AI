from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routes import churn, forecast, segment

app = FastAPI(title="InsightForge AI", version="1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(churn.router,    prefix="/api", tags=["Churn"])
app.include_router(forecast.router, prefix="/api", tags=["Forecast"])
app.include_router(segment.router,  prefix="/api", tags=["Segment"])

@app.get("/")
def home():
    return {"message": "InsightForge AI Running"}

@app.get("/api/health")
def health_check():
    return {
        "status": "running",
        "models": {
            "churn_model": "loaded" if churn.model is not None else "not loaded",
            "forecast_model": "loaded" if forecast.model is not None else "not loaded",
            "segmentation_model": "loaded" if segment.model is not None else "not loaded"
        }
    }
from fastapi.responses import FileResponse

@app.get("/api/sample-data")
def download_sample():
    return FileResponse(
        path="data/customer_churn.csv",
        filename="sample_customer_data.csv",
        media_type="text/csv"
    )