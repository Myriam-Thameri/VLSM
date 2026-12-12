from typing import Literal

import httpx
import ollama
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from . import ai, vlsm

app = FastAPI(title="Calculateur VLSM")


class Subnet(BaseModel):
    name: str = Field(min_length=1, max_length=40)
    hosts: int = Field(ge=1, le=16_777_214)
    growth: float = Field(0, ge=0, le=500)


class PlanRequest(BaseModel):
    cidr: str
    subnets: list[Subnet] = Field(min_length=1, max_length=256)
    reserved: list[str] = Field(default_factory=list, max_length=512)


class Allocation(BaseModel):
    name: str
    cidr: str


class LookupRequest(BaseModel):
    ip: str
    cidr: str
    allocations: list[Allocation]


class TextRequest(BaseModel):
    description: str = Field(min_length=10, max_length=4000)


class AuditRequest(PlanRequest):
    vendor: Literal["Cisco IOS", "Juniper Junos", "MikroTik RouterOS"] = "Cisco IOS"


@app.exception_handler(vlsm.VLSMError)
async def vlsm_error(_: Request, exc: vlsm.VLSMError):
    return JSONResponse({"detail": str(exc)}, status_code=422)


@app.exception_handler(ollama.ResponseError)
@app.exception_handler(httpx.HTTPError)
@app.exception_handler(ConnectionError)
@app.exception_handler(RuntimeError)
async def ai_error(_: Request, exc: Exception):
    return JSONResponse({"detail": f"Service IA indisponible : {exc}"}, 502)


def compute(req: PlanRequest):
    return vlsm.plan(req.cidr, [s.model_dump() for s in req.subnets], req.reserved)


@app.post("/api/vlsm")
def vlsm_plan(req: PlanRequest):
    return compute(req)


@app.post("/api/lookup")
def ip_lookup(req: LookupRequest):
    return vlsm.lookup(req.ip, req.cidr, [a.model_dump() for a in req.allocations])


@app.post("/api/ai/interpret")
async def interpret(req: TextRequest):
    return await ai.interpret(req.description)


@app.post("/api/ai/audit")
async def audit(req: AuditRequest):
    return await ai.audit(compute(req), req.vendor)  # plan recalculé côté serveur
