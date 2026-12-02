"""Central API v1 router."""

from fastapi import APIRouter

from backend.api.routes import (
    analytics,
    auth,
    cases,
    conflicts,
    decisions,
    documents,
    evidence,
    health,
    outcomes,
    policies,
    traces,
)

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(cases.router)
api_router.include_router(documents.router)
api_router.include_router(evidence.router)
api_router.include_router(conflicts.router)
api_router.include_router(policies.router)
api_router.include_router(decisions.router)
api_router.include_router(traces.router)
api_router.include_router(outcomes.router)
api_router.include_router(analytics.router)
