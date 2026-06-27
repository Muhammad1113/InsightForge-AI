from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
import pandas as pd
import numpy as np
import joblib

router = APIRouter()

try:
    model = joblib.load("model/sales_forecast_model.pkl")
    print("Forecast model loaded ✅")
except Exception as e:
    print(f"Forecast model load error: {e}")
    model = None

class ForecastRequest(BaseModel):
    periods: int = Field(default=12, ge=1, le=24, description="Months to forecast (1-24)")

@router.post("/predict-forecast")
async def predict_forecast(request: ForecastRequest):
    if model is None:
        raise HTTPException(status_code=500, detail="Model not loaded")

    try:
        periods = request.periods

        future   = model.make_future_dataframe(periods=periods, freq='MS')
        forecast = model.predict(future)

        forecast['yhat']       = np.expm1(forecast['yhat'])
        forecast['yhat_lower'] = np.expm1(forecast['yhat_lower'])
        forecast['yhat_upper'] = np.expm1(forecast['yhat_upper'])

        future_forecast = forecast.tail(periods)

        results = []
        for _, row in future_forecast.iterrows():
            results.append({
                "month":       row['ds'].strftime('%B %Y'),
                "predicted":   round(float(row['yhat']), 2),
                "lower_bound": round(float(row['yhat_lower']), 2),
                "upper_bound": round(float(row['yhat_upper']), 2),
            })

        best  = max(results, key=lambda x: x['predicted'])
        worst = min(results, key=lambda x: x['predicted'])

        return {
            "status":         "success",
            "periods":        periods,
            "forecast":       results,
            "best_month":     best['month'],
            "worst_month":    worst['month'],
            "total_forecast": round(sum(r['predicted'] for r in results), 2),
            "avg_monthly":    round(sum(r['predicted'] for r in results) / len(results), 2),
        }

    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))