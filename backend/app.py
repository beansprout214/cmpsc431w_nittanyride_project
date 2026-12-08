import sqlite3
from pydantic import BaseModel
from fastapi import FastAPI, Request, HTTPException
from starlette.middleware.sessions import SessionMiddleware
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, InvalidHashError
import os
from dotenv import load_dotenv
from pathlib import Path

load_dotenv()
app = FastAPI()
app.add_middleware(SessionMiddleware, secret_key=os.environ["SESSION_SECRET"])
ph = PasswordHasher()

def get_db():
  return sqlite3.connect(Path(__file__).resolve().parent.parent / "nittanyRide.db")

class Body(BaseModel):
  email:str
  password:str

@app.post("/api/login")
def login(request: Request, body: Body):
  email = body.email.strip().lower()
  connection = get_db()
  cursor = connection.cursor()
  row = cursor.execute("SELECT password,first_name FROM User WHERE email_address = ?",(email,)).fetchone()
  stored_hash = None
  if row and row[0]:
    stored_hash = row[0]
  if stored_hash:
    try:
      ph.verify(stored_hash,body.password)
    except (VerifyMismatchError, InvalidHashError):
      connection.close()
      raise HTTPException(status_code=401,detail="Invalid email or password")
  else:
    connection.close()
    raise HTTPException(status_code=401,detail="Invalid email or password")
  support = cursor.execute("SELECT 1 FROM Support_Staff WHERE support_email_address = ?",(email,)).fetchone()
  driver = cursor.execute("SELECT 1 FROM Driver WHERE driver_email_address = ?",(email,)).fetchone()
  rider = cursor.execute("SELECT 1 FROM Rider WHERE rider_email_address = ?",(email,)).fetchone()
  connection.close()
  role = None
  # Users only belong to a single role at any given time. This system is designed around that. Multi-role support is not intended for NittanyRide's MVP.
  if support:
    role = "support_staff"
  elif driver:
    role = "driver"
  elif rider:
    role = "rider"
  if not role:
    raise HTTPException(status_code=401,detail="Invalid email or password")
  request.session.clear()
  request.session["email"] = email
  request.session["role"] = role
  request.session["first_name"] = row[1]
  return {"first_name":row[1],"role":role}

@app.post("/api/logout")
def logout(request: Request):
  request.session.clear()
  return {"ok":True}

@app.get("/api/rider")
def rider(request: Request):
  if not request.session:
    raise HTTPException(status_code=401,detail="No session")
  if not request.session.get("role") == "rider":
    raise HTTPException(status_code=403,detail="Session role does not have permission to view this page")
  return {"ok":True}

@app.get("/api/driver")
def driver(request: Request):
  if not request.session:
    raise HTTPException(status_code=401,detail="No session")
  if not request.session.get("role") == "driver":
    raise HTTPException(status_code=403,detail="Session role does not have permission to view this page")
  return {"ok":True}

@app.get("/api/support_staff")
def support_staff(request: Request):
  if not request.session:
    raise HTTPException(status_code=401,detail="No session")
  if not request.session.get("role") == "support_staff":
    raise HTTPException(status_code=403,detail="Session role does not have permission to view this page")
  return {"ok":True}

@app.get("/api/me")
def me(request: Request):
  if not request.session:
    raise HTTPException(status_code=401,detail="No session")
  return {"first_name":request.session.get("first_name"),"role":request.session.get("role")}

@app.get("/api/rides/search")
def search_rides(request: Request, keyword: str='', min_fare: float=0,max_fare: float | None = None):
  rider(request)
  
  query = """
    SELECT
      r.ride_offering_ID AS id,
      r.description,
      r.Fare_rate AS fareRate,
      r.availability,
      v.make || ' ' || v.model AS vehicle,
      c.category_name,
      u.first_name || ' ' || u.last_name AS driver
    FROM Ride_Offerings AS r
    JOIN Vehicle_information AS v ON r.vehicle_ID = v.vehicle_ID
    JOIN Categories AS c ON r.category_ID = c.category_ID
    JOIN user AS u ON r.driver_email_address = u.email_address
    WHERE r.availability = 'Available'
      AND r.seat_capacity > 0
      AND r.fare_rate >= :min_fare
      AND (:max_fare is NULL or r.fare_rate <= :max_fare)
      AND (
        vehicle LIKE :keyword
        OR r.description LIKE :keyword
        OR c.category_name LIKE :keyword
        OR driver LIKE :keyword
      )
    ORDER BY r.fare_rate;
"""
  filters = {
    "keyword": f"%{keyword.strip()}%",
    "min_fare": min_fare,
    "max_fare": max_fare,
    }
  connection = get_db()
  try:
    connection.row_factory = sqlite3.Row
    rows = connection.execute(query,filters).fetchall()
    return [dict(row) for row in rows]
  finally:
    connection.close()