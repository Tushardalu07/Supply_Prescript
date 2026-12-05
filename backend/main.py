
from fastapi.middleware.cors import CORSMiddleware
from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel, Field
from psycopg.types.json import Jsonb
import psycopg
from typing import Any

from ml.src.predict import (
    predict_shipment,
    EXPECTED_FEATURES
)

from backend.database import get_db_connection
from backend.optimization import ActionOption, recommend_actions


app = FastAPI(title="Supply Prescript API")


# --------------------------------------------------
# DEFAULT RECOMMENDATION SETTINGS
# --------------------------------------------------

DEFAULT_RECOMMENDATION_BUDGET = 15000
DEFAULT_MAX_DELIVERY_DAYS = 14


# --------------------------------------------------
# CORS CONFIGURATION
# --------------------------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------
# REQUEST MODELS
# --------------------------------------------------

class ShipmentCreate(BaseModel):
    shipment_id: str = Field(min_length=1, max_length=50)
    shipping_days: int = Field(gt=0)
    expected_days: int = Field(gt=0)
    ml_features: dict[str, Any] | None = None


class ShipmentPredictionRequest(BaseModel):
    shipment: dict[str, Any]


class ExecuteDecisionRequest(BaseModel):
    decision_id: int = Field(gt=0)


class ActualOutcomeRequest(BaseModel):
    actual_days: int = Field(gt=0)
    actual_cost: float = Field(ge=0)


# --------------------------------------------------
# HOME ENDPOINT
# --------------------------------------------------

@app.get("/")
def home():
    return {
        "message": "Supply Prescript API is running"
    }


# --------------------------------------------------
# GET ALL SHIPMENTS
# --------------------------------------------------

@app.get("/shipments")
def get_shipments():

    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:

                cur.execute("""
                    SELECT
                        id,
                        shipment_id,
                        shipping_days,
                        expected_days,
                        created_at
                    FROM shipments
                    ORDER BY id DESC
                """)

                rows = cur.fetchall()

        return {
            "shipments": [
                {
                    "id": row[0],
                    "shipment_id": row[1],
                    "shipping_days": row[2],
                    "expected_days": row[3],
                    "created_at": (
                        row[4].isoformat()
                        if row[4] else None
                    )
                }
                for row in rows
            ]
        }

    except psycopg.Error:
        raise HTTPException(
            status_code=500,
            detail="Database error while fetching shipments"
        )


# --------------------------------------------------
# CREATE SHIPMENT WITH OPTIONAL ML FEATURES
# --------------------------------------------------

@app.post("/shipments")
def create_shipment(shipment: ShipmentCreate):

    try:

        # Validate ML features when provided
        if shipment.ml_features is not None:

            missing = (
                set(EXPECTED_FEATURES)
                - set(shipment.ml_features)
            )

            extra = (
                set(shipment.ml_features)
                - set(EXPECTED_FEATURES)
            )

            if missing or extra:
                raise HTTPException(
                    status_code=422,
                    detail={
                        "missing_features": sorted(missing),
                        "unexpected_features": sorted(extra)
                    }
                )

            # Validate values using the trained ML prediction pipeline
            predict_shipment(shipment.ml_features)

        with get_db_connection() as conn:
            with conn.cursor() as cur:

                cur.execute("""
                    INSERT INTO shipments (
                        shipment_id,
                        shipping_days,
                        expected_days,
                        ml_features
                    )
                    VALUES (%s, %s, %s, %s)
                    RETURNING
                        id,
                        shipment_id,
                        shipping_days,
                        expected_days,
                        created_at
                """, (
                    shipment.shipment_id,
                    shipment.shipping_days,
                    shipment.expected_days,
                    (
                        Jsonb(shipment.ml_features)
                        if shipment.ml_features is not None
                        else None
                    )
                ))

                row = cur.fetchone()

        return {
            "message": "Shipment created successfully",
            "shipment": {
                "id": row[0],
                "shipment_id": row[1],
                "shipping_days": row[2],
                "expected_days": row[3],
                "created_at": (
                    row[4].isoformat()
                    if row[4] else None
                ),
                "ml_features_saved": (
                    shipment.ml_features is not None
                )
            }
        }

    except HTTPException:
        raise

    except psycopg.errors.UniqueViolation:
        raise HTTPException(
            status_code=409,
            detail="This shipment ID already exists"
        )

    except (ValueError, TypeError) as error:
        raise HTTPException(
            status_code=422,
            detail=str(error)
        )

    except psycopg.Error:
        raise HTTPException(
            status_code=500,
            detail="Database error while creating shipment"
        )


# --------------------------------------------------
# DELETE SHIPMENT
# --------------------------------------------------

@app.delete("/shipments/{shipment_id}")
def delete_shipment(shipment_id: str):

    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:

                cur.execute("""
                    DELETE FROM shipments
                    WHERE shipment_id = %s
                    RETURNING shipment_id
                """, (shipment_id,))

                deleted = cur.fetchone()

                if not deleted:
                    raise HTTPException(
                        status_code=404,
                        detail="Shipment not found"
                    )

        return {
            "message": "Shipment deleted successfully",
            "shipment_id": deleted[0]
        }

    except HTTPException:
        raise

    except psycopg.Error:
        raise HTTPException(
            status_code=500,
            detail="Database error while deleting shipment"
        )


# --------------------------------------------------
# BASELINE RECOMMENDATION OPTIONS
# --------------------------------------------------

def get_recommendation_options(
    shipment,
    budget=DEFAULT_RECOMMENDATION_BUDGET,
    max_delivery_days=DEFAULT_MAX_DELIVERY_DAYS,
    ml_prediction=None
):
    shipping_days = shipment["shipping_days"]
    expected_days = shipment["expected_days"]

    options = [
        {
            "id": 1,
            "type": "Air Freight",
            "extra_cost": 12000,
            "delivery_days": 2,
            "score": 0.91
        },
        {
            "id": 2,
            "type": "Secondary Supplier",
            "extra_cost": 7000,
            "delivery_days": 4,
            "score": 0.78
        },
        {
            "id": 3,
            "type": "Delay Launch",
            "extra_cost": 0,
            "delivery_days": max(shipping_days, expected_days),
            "score": 0.55
        }
    ]

    # Apply an explainable ML-informed decision score.
   
    # Risk-aware recommendation scoring.
    if ml_prediction is not None:
        delay_probability = float(
            ml_prediction["delay_probability"]
        )

        predicted_late_risk = int(
            ml_prediction["predicted_late_risk"]
        )

        # Prioritize speed when the model predicts a late shipment.
        risk_category = ml_prediction["risk_category"]

        # Category-specific recommendation priorities.
        risk_weights = {
          "High": 0.90,
          "Medium": 0.70,
          "Low": 0.35
       }

        speed_weight = risk_weights.get(risk_category, 0.70)
        cost_weight = 1 - speed_weight
        cost_weight = 1 - speed_weight

        for option in options:
            delivery_speed = 1 - min(
                option["delivery_days"] /
                max(max_delivery_days, 1),
                1
            )

            cost_efficiency = 1 - min(
                option["extra_cost"] / 12000,
                1
            )

            option["score"] = round(
                speed_weight * delivery_speed
                + cost_weight * cost_efficiency,
                4
            )


    action_options = [
        ActionOption(
            id=option["id"],
            type=option["type"],
            extra_cost=option["extra_cost"],
            delivery_days=option["delivery_days"]
        )
        for option in options
    ]

    recommended_ids = {
        option.id
        for option in recommend_actions(
            action_options,
            budget=budget,
            max_delivery_days=max_delivery_days
        )
    }

    return [
        option
        for option in options
        if option["id"] in recommended_ids
    ]


# --------------------------------------------------
# GET SHIPMENT RECOMMENDATIONS
# --------------------------------------------------

@app.get("/shipments/{shipment_id}/recommendations")
def get_recommendations(
    shipment_id: str,

    budget: float = Query(
        default=DEFAULT_RECOMMENDATION_BUDGET,
        ge=0,
        allow_inf_nan=False
    ),

    max_delivery_days: int = Query(
        default=DEFAULT_MAX_DELIVERY_DAYS,
        ge=0
    )
):
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("""
                    SELECT
                        shipment_id,
                        shipping_days,
                        expected_days,
                        ml_features
                    FROM shipments
                    WHERE shipment_id = %s
                """, (shipment_id,))

                row = cur.fetchone()

        if not row:
            raise HTTPException(
                status_code=404,
                detail="Shipment not found"
            )

        shipment = {
            "shipment_id": row[0],
            "shipping_days": row[1],
            "expected_days": row[2]
        }

        # Support legacy records and existing test fixtures.
        ml_features = row[3] if len(row) > 3 else None

        prediction = None

        if ml_features:
            prediction = predict_shipment(ml_features)

        options = get_recommendation_options(
            shipment,
            budget=budget,
            max_delivery_days=max_delivery_days,
            ml_prediction=prediction
        )

        return {
            "shipment_id": shipment_id,
            "prediction": prediction,
            "options": options,
            "recommendation_mode": (
                "ml_risk_aware"
                if prediction is not None
                else "baseline"
            ),
            "note": (
                "Recommendations use an ML-informed decision score."
                if prediction is not None
                else "Baseline recommendations; ML features unavailable."
            )
        }

    except HTTPException:
        raise

    except (ValueError, TypeError) as error:
        raise HTTPException(
            status_code=422,
            detail=str(error)
        )

    except psycopg.Error:
        raise HTTPException(
            status_code=500,
            detail="Database error"
        )


# --------------------------------------------------
# EXECUTE AND SAVE A DECISION
# --------------------------------------------------


@app.post("/shipments/{shipment_id}/execute")
def execute_decision(
    shipment_id: str,
    request: ExecuteDecisionRequest,

    budget: float = Query(
        default=DEFAULT_RECOMMENDATION_BUDGET,
        ge=0,
        allow_inf_nan=False
    ),

    max_delivery_days: int = Query(
        default=DEFAULT_MAX_DELIVERY_DAYS,
        ge=0
    )
):
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:

                cur.execute("""
                    SELECT
                        shipment_id,
                        shipping_days,
                        expected_days,
                        ml_features
                    FROM shipments
                    WHERE shipment_id = %s
                """, (shipment_id,))

                row = cur.fetchone()

                if not row:
                    raise HTTPException(
                        status_code=404,
                        detail="Shipment not found"
                    )

                shipment = {
                    "shipment_id": row[0],
                    "shipping_days": row[1],
                    "expected_days": row[2]
                }

                # Support older shipments and existing test fixtures.
                ml_features = row[3] if len(row) > 3 else None

                prediction = None

                if ml_features:
                    prediction = predict_shipment(ml_features)

                # Use the same ML-informed scoring as GET recommendations.
                options = get_recommendation_options(
                    shipment,
                    budget=budget,
                    max_delivery_days=max_delivery_days,
                    ml_prediction=prediction
                )

                selected = next(
                    (
                        option
                        for option in options
                        if option["id"] == request.decision_id
                    ),
                    None
                )

                if not selected:
                    raise HTTPException(
                        status_code=404,
                        detail="Recommendation not found"
                    )

                cur.execute("""
                    INSERT INTO decisions (
                        shipment_id,
                        decision_id,
                        decision_type,
                        predicted_days,
                        predicted_cost,
                        score
                    )
                    VALUES (%s, %s, %s, %s, %s, %s)
                    RETURNING id
                """, (
                    shipment_id,
                    selected["id"],
                    selected["type"],
                    selected["delivery_days"],
                    selected["extra_cost"],
                    selected["score"]
                ))

                decision_record_id = cur.fetchone()[0]

                cur.execute("""
                    INSERT INTO outcomes (
                        decision_record_id
                    )
                    VALUES (%s)
                """, (decision_record_id,))

        return {
            "status": "success",
            "message": "Decision saved successfully",
            "decision_record_id": decision_record_id,
            "decision": selected["type"],
            "score": selected["score"],
            "recommendation_mode": (
                "ml_risk_aware"
                if prediction is not None
                else "baseline"
            )
        }

    except HTTPException:
        raise

    except (ValueError, TypeError) as error:
        raise HTTPException(
            status_code=422,
            detail=str(error)
        )

    except psycopg.Error:
        raise HTTPException(
            status_code=500,
            detail="Database error while saving decision"
        )


# --------------------------------------------------
# GET DECISION OUTCOMES
# --------------------------------------------------

@app.get("/outcomes")
def get_outcomes():

    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:

                cur.execute("""
                    SELECT
                        d.shipment_id,
                        d.decision_type,
                        d.predicted_cost,
                        o.actual_cost,
                        d.predicted_days,
                        o.actual_days
                    FROM decisions d
                    JOIN outcomes o
                        ON d.id = o.decision_record_id
                    ORDER BY d.id DESC
                """)

                rows = cur.fetchall()

        return {
            "outcomes": [
                {
                    "shipment_id": row[0],
                    "decision": row[1],
                    "predicted_cost": float(row[2]),
                    "actual_cost": (
                        float(row[3])
                        if row[3] is not None
                        else None
                    ),
                    "predicted_days": row[4],
                    "actual_days": row[5]
                }
                for row in rows
            ]
        }

    except psycopg.Error:
        raise HTTPException(
            status_code=500,
            detail="Database error while fetching outcomes"
        )


# --------------------------------------------------
# UPDATE ACTUAL OUTCOME
# --------------------------------------------------

@app.put("/outcomes/{decision_record_id}")
def update_actual_outcome(
    decision_record_id: int,
    outcome: ActualOutcomeRequest
):

    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:

                cur.execute("""
                    UPDATE outcomes
                    SET
                        actual_days = %s,
                        actual_cost = %s
                    WHERE decision_record_id = %s
                    RETURNING id
                """, (
                    outcome.actual_days,
                    outcome.actual_cost,
                    decision_record_id
                ))

                if not cur.fetchone():
                    raise HTTPException(
                        status_code=404,
                        detail="Decision outcome not found"
                    )

        return {
            "message": "Actual outcome saved successfully"
        }

    except HTTPException:
        raise

    except psycopg.Error:
        raise HTTPException(
            status_code=500,
            detail="Database error while updating outcome"
        )


# --------------------------------------------------
# XGBOOST SHIPMENT PREDICTION ENDPOINT
# --------------------------------------------------

@app.post("/predict")
def predict_shipment_endpoint(
    request: ShipmentPredictionRequest
):

    try:
        result = predict_shipment(request.shipment)

        return {
            "status": "success",
            "prediction": result
        }

    except (ValueError, TypeError) as error:
        raise HTTPException(
            status_code=422,
            detail=str(error)
        )

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Shipment prediction failed"
        )
# --------------------------------------------------
# GET PREDICTION FOR A SAVED SHIPMENT
# --------------------------------------------------

@app.get("/shipments/{shipment_id}/prediction")
def get_shipment_prediction(shipment_id: str):

    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:

                cur.execute("""
                    SELECT ml_features
                    FROM shipments
                    WHERE shipment_id = %s
                """, (shipment_id,))

                row = cur.fetchone()

        if not row:
            raise HTTPException(
                status_code=404,
                detail="Shipment not found"
            )

        ml_features = row[0]

        if not ml_features:
            raise HTTPException(
                status_code=422,
                detail="ML features are not available for this shipment"
            )

        prediction = predict_shipment(ml_features)

        return {
            "status": "success",
            "shipment_id": shipment_id,
            "prediction": prediction
        }

    except HTTPException:
        raise

    except (ValueError, TypeError) as error:
        raise HTTPException(
            status_code=422,
            detail=str(error)
        )

    except psycopg.Error:
        raise HTTPException(
            status_code=500,
            detail="Database error while fetching shipment prediction"
        )

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Shipment prediction failed"
        )