from fastapi import APIRouter, UploadFile, File, HTTPException
import pandas as pd
import numpy as np
import joblib
import json
import io

router = APIRouter()

try:
    model   = joblib.load("model/segmentation_model.pkl")
    scaler  = joblib.load("model/segmentation_scaler.pkl")
    pca     = joblib.load("model/segmentation_pca.pkl")

    with open("model/segment_labels.json") as f:
        segment_labels = json.load(f)

    print("Segmentation models loaded ✅")
except Exception as e:
    print(f"Segmentation model load error: {e}")
    model = scaler = pca = None
    segment_labels = {}

FIX_COLS = [
    'MultipleLines', 'OnlineSecurity', 'OnlineBackup',
    'DeviceProtection', 'TechSupport', 'StreamingTV', 'StreamingMovies'
]

SEG_FEATURES = [
    'tenure', 'MonthlyCharges', 'TotalCharges',
    'Contract', 'InternetService',
    'OnlineSecurity', 'TechSupport'
]

@router.post("/predict-segment")
async def predict_segment(file: UploadFile = File(...)):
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

        if 'customerID' in df.columns:
            df = df.drop('customerID', axis=1)

        missing_cols = [c for c in SEG_FEATURES if c not in df.columns]
        if missing_cols:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"This model expects telecom customer data with specific columns. "
                    f"Missing: {', '.join(missing_cols)}. "
                    f"Download the sample CSV from this page to see the exact format expected."
                )
            )

        df['TotalCharges'] = pd.to_numeric(df['TotalCharges'], errors='coerce')
        df['TotalCharges'] = df['TotalCharges'].fillna(df['TotalCharges'].median())

        for col in FIX_COLS:
            if col in df.columns:
                df[col] = df[col].replace('No internet service', 'No')
                df[col] = df[col].replace('No phone service', 'No')

        X = df[SEG_FEATURES]

        X_scaled = scaler.transform(X)
        clusters = model.predict(X_scaled)
        X_pca = pca.transform(X_scaled)

        results = []
        for i in range(len(df)):
            cluster = int(clusters[i])
            label   = segment_labels.get(str(cluster), f"Cluster {cluster}")

            results.append({
                "customer_index": i,
                "cluster":        cluster,
                "segment":        label,
                "pca1":           round(float(X_pca[i, 0]), 3),
                "pca2":           round(float(X_pca[i, 1]), 3),
                "tenure":         float(df.iloc[i]['tenure']),
                "monthly_charges": float(df.iloc[i]['MonthlyCharges']),
            })

        segment_summary = {}
        for cluster_id, label in segment_labels.items():
            cluster_mask = clusters == int(cluster_id)
            if cluster_mask.sum() > 0:
                segment_summary[label] = {
                    "count":       int(cluster_mask.sum()),
                    "percentage":  round(cluster_mask.mean() * 100, 1),
                    "avg_tenure":  round(float(df[cluster_mask]['tenure'].mean()), 1),
                    "avg_monthly": round(float(df[cluster_mask]['MonthlyCharges'].mean()), 2),
                }

        return {
            "status":          "success",
            "total":           len(df),
            "results":         results,
            "segment_summary": segment_summary,
        }

    except HTTPException:
        raise
    except Exception as e:
        print("ERROR:", str(e))
        raise HTTPException(status_code=400, detail=str(e))