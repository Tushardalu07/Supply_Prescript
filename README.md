# SupplyPrescript

**SupplyPrescript** is a shipment decision-support application that combines machine-learning-based delivery-risk prediction with shipment recommendations, decision execution, and outcome tracking.

The application consists of a React frontend, FastAPI backend, PostgreSQL database, and XGBoost machine-learning module.

## 1. Project Features

- Create and view shipments.
- Predict shipment late-delivery risk and estimated days late using XGBoost V2.
- Retrieve recommendations for shipments.
- Execute selected shipment decisions.
- Record actual decision outcomes.
- View outcome data through analytics.
- Validate predictions and backend functionality using automated tests.

## 2. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite, React Router, Axios, Recharts, Framer Motion |
| Backend | Python, FastAPI, Pydantic, Uvicorn |
| Database | PostgreSQL, Psycopg 3 |
| Machine Learning | Python, XGBoost, Pandas, NumPy, Scikit-learn, Joblib |
| Testing | Pytest, unittest |

## 3. Project Structure

```text
Supply_Prescript/
│
├── backend/
│   ├── backups/
│   ├── tests/
│   ├── database.py
│   ├── init_db.py
│   ├── main.py
│   ├── optimization.py
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Analytics.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   └── ShipmentDetail.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   └── App.jsx
│   └── package.json
│
├── ml/
│   ├── artifacts/
│   ├── backups/
│   ├── data/
│   ├── experiments/
│   ├── reports/
│   ├── src/
│   │   ├── predict.py
│   │   ├── train_model.py
│   │   └── validation and audit scripts
│   ├── tests/
│   └── requirements.txt
│
└── README.md
```

## 4. Machine Learning Module

### Production Model

The production prediction interface uses **XGBoost V2**, combining two machine-learning models:

1. **XGBoost Classifier:** Predicts shipment late-delivery risk.
2. **XGBoost Regressor:** Estimates the expected number of days late.

The prediction interface is implemented in:

`ml/src/predict.py`

### Production Model Artifacts

```text
ml/artifacts/
├── delay_classifier.joblib
├── days_late_regressor.joblib
└── model_metadata.json
```

The prediction module loads the model metadata, including the model version and classification threshold.

**Production model version:** `xgboost-v2`

**Classification threshold:** `0.35`

### Input Features

The V2 model uses the following 16 features:

1. `Type`
2. `Category Id`
3. `Category Name`
4. `Customer Segment`
5. `Department Id`
6. `Department Name`
7. `Market`
8. `Order Item Discount`
9. `Order Item Discount Rate`
10. `Order Item Product Price`
11. `Order Item Quantity`
12. `Product Category Id`
13. `Product Price`
14. `Shipping Mode`
15. `order_month`
16. `order_dayofweek`

### Dataset and Validation

**Dataset:** `DataCoSupplyChainDataset.csv`

| Dataset Information | Value |
|---|---:|
| Original records | 180,519 |
| Original columns | 53 |
| Cancelled rows excluded | 7,754 |
| Cleaned records | 172,765 |
| Eligible unique orders | 62,897 |

### Data Splitting Strategy

An order-aware chronological 70:10:20 split was used.

| Split | Orders | Rows |
|---|---:|---:|
| Training | 44,027 | 132,175 |
| Validation | 6,290 | 18,807 |
| Testing | 12,580 | 21,783 |
| **Total** | **62,897** | **172,765** |

No order overlap was detected between the training, validation, and testing sets. Chronological ordering was also validated.

### V2 Classification Evaluation

The classification threshold was selected using maximum F1-score on validation data.

| Metric | Test Result |
|---|---:|
| Decision Threshold | 0.35 |
| Accuracy | 57.999% |
| Precision | 57.894% |
| Recall | 98.062% |
| F1-score | 72.806% |
| ROC-AUC | 74.429% |

### Confusion Matrix

| Actual / Predicted | On-time | Late |
|---|---:|---:|
| On-time | 387 | 8,907 |
| Late | 242 | 12,247 |

### Regression Evaluation

| Metric | Result |
|---|---:|
| Mean Absolute Error (MAE) | 0.702 days |
| Root Mean Squared Error (RMSE) | 0.891 days |

**Evaluation Note:** The V2 classifier achieves high recall for late-risk shipments but generates a substantial number of false positives. Predictions should be treated as decision-support estimates, not guarantees of delivery outcomes.

Detailed evaluation reports:

- `ml/reports/model_evaluation.md`
- `ml/reports/metrics.json`

V3, V4, and V5 are retained as experimental model records. V2 remains the configured production model.

## 5. Prerequisites

Install the following before running the application:

- Python 3.10 or compatible version
- Node.js and npm
- PostgreSQL
- Git

The following instructions use Windows PowerShell.

## 6. Installation and Setup

### Step 1: Clone the Repository

```powershell
git clone https://github.com/Tushardalu07/Supply_Prescript.git

cd Supply_Prescript
```

### Step 2: Create a Python Virtual Environment

```powershell
python -m venv .venv

.\.venv\Scripts\Activate.ps1
```

### Step 3: Install Python Dependencies

Install backend dependencies:

```powershell
python -m pip install -r backend/requirements.txt
```

Install machine-learning dependencies:

```powershell
python -m pip install -r ml/requirements.txt
```

### Step 4: Configure PostgreSQL

Start PostgreSQL and create the project database if it does not already exist.

```sql
CREATE DATABASE supply_prescript;
```

The database configuration in `backend/database.py` uses:

| Setting | Value |
|---|---|
| Host | localhost |
| Port | 5432 |
| Database | supply_prescript |
| Username | postgres |
| Password | DB_PASSWORD environment variable |

Set the database password securely in PowerShell:

```powershell
$securePassword = Read-Host "Enter PostgreSQL password" -AsSecureString

$env:DB_PASSWORD = [System.Net.NetworkCredential]::new("", $securePassword).Password
```

Initialize the database tables:

```powershell
python -m backend.init_db
```

The initialization script creates:

- `shipments`
- `decisions`
- `outcomes`

It also adds the `ml_features` JSONB column to the shipments table if it does not already exist.

**Important:** Keep the `DB_PASSWORD` environment variable set in the same terminal session used to run the backend.

### Step 5: Start the Backend

From the project root:

```powershell
python -m uvicorn backend.main:app --reload --port 8001
```

Backend API:

`http://localhost:8001`

Interactive API documentation:

`http://localhost:8001/docs`

### Step 6: Start the Frontend

Open a second PowerShell terminal.

```powershell
cd frontend
```

Install frontend dependencies:

```powershell
npm install
```

Start the development server:

```powershell
npm run dev
```

Open the local URL displayed by Vite in your browser.

The frontend API service currently uses:

`http://localhost:8001`

## 7. Backend API Endpoints

The following endpoints are defined in `backend/main.py`.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/` | API root |
| GET | `/shipments` | Retrieve shipments |
| POST | `/shipments` | Create a shipment |
| DELETE | `/shipments/{shipment_id}` | Delete a shipment |
| GET | `/shipments/{shipment_id}/recommendations` | Retrieve shipment recommendations |
| POST | `/shipments/{shipment_id}/execute` | Execute a selected decision |
| GET | `/outcomes` | Retrieve recorded outcomes |
| PUT | `/outcomes/{decision_record_id}` | Update an outcome |
| POST | `/predict` | Request a prediction |
| GET | `/shipments/{shipment_id}/prediction` | Retrieve a saved shipment prediction |

For detailed request and response schemas, run the backend and visit:

`http://localhost:8001/docs`

## 8. Database Structure

The application uses PostgreSQL with three main tables.

### Shipments

Stores:

- Shipment identifier
- Shipping days
- Expected delivery days
- Creation timestamp
- ML features in JSONB format

### Decisions

Stores:

- Shipment reference
- Decision identifier
- Decision type
- Predicted delivery days
- Predicted cost
- Decision score
- Creation timestamp

### Outcomes

Stores:

- Decision record reference
- Actual delivery days
- Actual cost
- Creation timestamp

Foreign-key relationships connect decisions to shipments and outcomes to decisions.

## 9. Testing

Run the complete backend and machine-learning test suites from the project root:

```powershell
python -m pytest backend ml -v
```

**Recorded test result:**

| Test Status | Result |
|---|---:|
| Passed | 41 |
| Failed | 0 |
| Warnings | 1 |

The tests cover prediction validation, model version, classification threshold, risk categories, shipment validation, backend APIs, and optimization functionality.

The warning is retained in the recorded test result; rerun the tests in your environment to verify the current status.

## 10. Team Contributions

The project work was divided among four team members.

| Team Member | Responsibility |
|---|---|
| Satyendra | Predictive ML model, data preparation, shipment delay classification and delay-duration prediction |
| Shubham | Optimization engine |
| Aasavari | Backend development and PostgreSQL integration |
| Tushar | React frontend and dashboard |

## 11. Important Notes

- Do not commit database passwords or other sensitive credentials.
- The frontend API base URL is currently configured in `frontend/src/services/api.js`.
- The production prediction module expects the XGBoost V2 artifacts listed above.
- Keep experimental model scripts and reports separate from the production prediction path.
- Model outputs are estimates based on historical data and should be evaluated alongside operational information.

## 12. GitHub Repository

**Project Repository:**

https://github.com/Tushardalu07/Supply_Prescript

---

**SupplyPrescript — Intelligent Shipment Prediction and Decision Support System**
