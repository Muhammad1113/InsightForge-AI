# InsightForge AI

**Enterprise-grade ML analytics platform** — customer churn prediction, sales forecasting, and customer segmentation, with built-in explainability (SHAP) and a custom dashboard UI.

Built as an end-to-end portfolio project: data cleaning → model training → hyperparameter tuning → explainability → REST API → interactive frontend.

---

## What it does

A company can upload its customer data and instantly get:

| Model | Type | What it answers |
|---|---|---|
| **Churn Prediction** | Classification (XGBoost) | "Which customers are likely to leave, and why?" |
| **Sales Forecast** | Time Series (Prophet) | "What will revenue look like over the next 1–24 months?" |
| **Customer Segmentation** | Clustering (K-Means + PCA) | "What natural groups exist in our customer base?" |

Every prediction comes with **plain-language reasoning** — not just a number.

---

## Demo

> Upload a CSV, run a prediction, click any row to see the full explanation.

- **Churn page** — click a customer row to open a SHAP breakdown showing exactly which features pushed risk up or down.
- **Forecast page** — generates a trend chart with 95% confidence intervals.
- **Segmentation page** — PCA scatter plot + per-segment business profile (Champions, At Risk, New, VIP Loyal).

### Screenshots

**Dashboard**
![Dashboard](screenshots/01-dashboard.png)

**Churn Prediction — upload & results**
![Churn upload](screenshots/02-churn-upload.png)
![Churn predictions table](screenshots/03-churn-predictions.png)

**Churn Prediction — SHAP explanation modal**
![SHAP modal](screenshots/04-churn-shap-modal.png)

**Sales Forecast — trend chart**
![Forecast chart](screenshots/05-forecast-chart.png)
![Forecast breakdown table](screenshots/06-forecast-table.png)

**Customer Segmentation — PCA visualization**
![Segmentation scatter](screenshots/07-segment-scatter.png)
![Segmentation table](screenshots/08-segment-table.png)
![Segment detail modal](screenshots/09-segment-modal.png)

---

## Tech stack

**Backend**
- FastAPI (REST API, 3 prediction endpoints + health check)
- XGBoost — churn classification
- Facebook Prophet — sales forecasting
- Scikit-learn — K-Means clustering, preprocessing pipelines
- SHAP — model explainability
- Pandas / NumPy

**Frontend**
- HTML / CSS / vanilla JavaScript (no framework)
- Custom SVG charts (no charting library)
- Dark/light theme system, modal + toast components built from scratch

---

## Model details

### Churn Prediction
- **Algorithm:** XGBoost inside a `Pipeline` + `ColumnTransformer` (no data leakage — encoding fit only on training data)
- **Imbalance handling:** `scale_pos_weight` (not SMOTE — avoids synthetic data risk)
- **Tuning:** `RandomizedSearchCV` with 5-fold stratified cross-validation, scored on ROC-AUC
- **Result:** ROC-AUC **84.4%**, Recall **79%** (prioritized over raw accuracy — a missed churner costs more than a false alarm)
- **Explainability:** SHAP `TreeExplainer` returns the top 3 features driving each individual prediction

### Sales Forecasting
- **Algorithm:** Facebook Prophet with multiplicative seasonality
- **Preprocessing:** Log transform applied only when skewness exceeds 0.75, train/test split done before any transformation
- **Result:** MAPE **4.5%** on held-out test months

### Customer Segmentation
- **Algorithm:** K-Means (K selected via Elbow + Silhouette score) on scaled features inside a `Pipeline`
- **Dimensionality reduction:** PCA for 2D visualization (71% variance explained)
- **Output:** 4 labeled, business-readable segments — not just cluster numbers

---

## Project structure

```
InsightForge-AI/
├── backend/
│   ├── app/
│   │   └── routes/
│   │       ├── churn.py
│   │       ├── forecast.py
│   │       └── segment.py
│   ├── model/              # trained .pkl models
│   ├── data/                # sample datasets
│   ├── notebook/            # training notebooks
│   ├── main.py
│   └── requirements.txt
└── frontend/
    ├── index.html           # dashboard
    ├── churn.html
    ├── forecast.html
    ├── segment.html
    ├── css/
    └── js/
```

---

## Running it locally

**Backend**
```bash
cd backend
python -m venv venv
venv\Scripts\activate          # Windows
pip install -r requirements.txt
uvicorn main:app --reload
```
API runs at `http://127.0.0.1:8000` — interactive docs at `/docs`.

**Frontend**
```bash
cd frontend
```
Open `index.html` directly, or serve it with VS Code's Live Server extension.

---

## API endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Check model load status |
| `GET` | `/api/sample-data` | Download a sample CSV to test with |
| `POST` | `/api/predict-churn` | Upload customer CSV → churn predictions + SHAP reasons |
| `POST` | `/api/predict-forecast` | `{ "periods": 12 }` → monthly revenue forecast |
| `POST` | `/api/predict-segment` | Upload customer CSV → segment assignments |

---

## Known limitations

- The churn and segmentation models are trained on the [IBM Telco Customer Churn](https://www.kaggle.com/datasets/blastchar/telco-customer-churn) schema — uploaded CSVs must match that column structure. A sample file is available via the "Download sample CSV" button on each page.
- The forecast model is pre-trained on a public airline passenger dataset to demonstrate seasonality detection. In production, this would retrain on the client's own historical sales data.

---

## Author

Muhammad Qasim
