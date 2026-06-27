from fastapi import APIRouter, UploadFile, File, HTTPException
import pandas as pd
import numpy as np
import joblib
import shap
import io

router = APIRouter()

try:
    model = joblib.load("model/churn_model.pkl")
    print("Churn model loaded ✅")
except Exception as e:
    print(f"Churn model load error: {e}")
    model = None

FIX_COLS = [
    'MultipleLines', 'OnlineSecurity', 'OnlineBackup',
    'DeviceProtection', 'TechSupport', 'StreamingTV', 'StreamingMovies'
]

REQUIRED_COLUMNS = [
    'tenure', 'MonthlyCharges', 'TotalCharges', 'Contract',
    'InternetService', 'PaymentMethod', 'gender', 'SeniorCitizen'
]

@router.post("/predict-churn")
async def predict_churn(file: UploadFile = File(...)):
    if model is None:
        raise HTTPException(status_code=500, detail="Model not loaded")

    if not file.filename.endswith('.csv'):
        raise HTTPException(
            status_code=400,
            detail="Only CSV files are supported. Please upload a .csv file"
        )

    try:
        contents = await file.read()

        if len(contents) == 0:
            raise HTTPException(status_code=400, detail="Uploaded file is empty")

        text = contents.decode('utf-8-sig')
        lines = text.splitlines()
        cleaned_lines = [line.strip().strip('"') for line in lines]
        cleaned_text = '\n'.join(cleaned_lines)

        df = pd.read_csv(io.StringIO(cleaned_text))

        if df.empty:
            raise HTTPException(status_code=400, detail="CSV has no data rows")

        print("RAW COLUMNS:", df.columns.tolist())
        print("RAW SHAPE:", df.shape)

        if 'customerID' in df.columns:
            df = df.drop('customerID', axis=1)
        if 'Churn' in df.columns:
            df = df.drop('Churn', axis=1)

        # Better error message — schema mismatch ke liye
        missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
        if missing:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"This model expects telecom customer data with specific columns. "
                    f"Missing: {', '.join(missing)}. "
                    f"Download the sample CSV from this page to see the exact format expected."
                )
            )

        df['TotalCharges'] = pd.to_numeric(df['TotalCharges'], errors='coerce')
        df['TotalCharges'] = df['TotalCharges'].fillna(df['TotalCharges'].median())

        for col in FIX_COLS:
            if col in df.columns:
                df[col] = df[col].replace('No internet service', 'No')
                df[col] = df[col].replace('No phone service', 'No')

        probabilities = model.predict_proba(df)[:, 1]
        predictions   = model.predict(df)

        explainer   = shap.TreeExplainer(model.named_steps['model'])
        X_processed = model.named_steps['preprocessor'].transform(df)
        shap_values = explainer.shap_values(X_processed)

        cat_cols = list(
            model.named_steps['preprocessor']
            .named_transformers_['cat']
            .feature_names_in_
        )
        num_cols = [c for c in df.columns if c not in cat_cols]
        feature_names = cat_cols + num_cols

        results = []
        for i in range(len(df)):
            shap_vals      = shap_values[i]
            feature_impact = list(zip(feature_names, shap_vals))
            feature_impact.sort(key=lambda x: abs(x[1]), reverse=True)

            reasons = []
            for feat, impact in feature_impact[:3]:
                reasons.append({
                    "feature":   feat,
                    "impact":    round(float(impact), 3),
                    "direction": "increases" if impact > 0 else "decreases"
                })

            results.append({
                "customer_index": i,
                "churn_probability": round(float(probabilities[i]) * 100, 2),
                "prediction": "Churn" if predictions[i] == 1 else "No Churn",
                "risk_level": (
                    "High"   if probabilities[i] > 0.7 else
                    "Medium" if probabilities[i] > 0.4 else
                    "Low"
                ),
                "top_reasons": reasons
            })

        return {
            "status":      "success",
            "total":       len(df),
            "churn_count": int(predictions.sum()),
            "churn_rate":  round(float(predictions.mean()) * 100, 2),
            "results":     results
        }

    except HTTPException:
        raise
    except Exception as e:
        print("ERROR:", str(e))
        raise HTTPException(status_code=400, detail=str(e))