import sqlite3
from pydantic import BaseModel, Field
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

class offeringBody(BaseModel):
  vehicle_id: str
  category_id: str
  description: str = Field(min_length=1, max_length=250)
  fare: float = Field(gt=0, allow_inf_nan=False)
  seats: int = Field(gt=0)

class BookingBody(BaseModel):
  ride_id: str
  seats: int = Field(gt=0)
  card_id: str

class EditOfferingBody(BaseModel):
  description: str = Field(min_length=1, max_length=250)
  fare: float = Field(gt=0, allow_inf_nan=False)
  seats: int = Field(ge=0)
  original_seats: int = Field(ge=0)

@app.post("/api/login")
def login(request: Request, body: Body):
  # Takes the email and strips it of whitespace and converts it to lowercase
  email = body.email.strip().lower()
  connection = get_db()
  cursor = connection.cursor()
  
  # Fetches the hashed password and first name based on the email address
  row = cursor.execute("SELECT password,first_name FROM User WHERE email_address = ?",(email,)).fetchone()
  # Fetches the hashed password, rejects if it doesn't exist or fails to match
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
  # Only reaches this point if the password exists and matches
  support = cursor.execute("SELECT 1 FROM Support_Staff WHERE support_email_address = ?",(email,)).fetchone()
  driver = cursor.execute("SELECT 1 FROM Driver WHERE driver_email_address = ?",(email,)).fetchone()
  rider = cursor.execute("SELECT 1 FROM Rider WHERE rider_email_address = ?",(email,)).fetchone()
  connection.close()
  role = None
  # Users only belong to a single role at any given time, and this system is
  # designed around that. Multi-role support is not intended for NittanyRide's MVP.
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
  # Logs the user out by clearing the session, which removes the data related to the user's login
  request.session.clear()
  return {"ok":True}

@app.get("/api/rider")
def rider(request: Request):
  # Checks that the user has a session and if their session contains the correct role. Rejects otherwise
  if not request.session:
    raise HTTPException(status_code=401,detail="No session")
  if not request.session.get("role") == "rider":
    raise HTTPException(status_code=403,detail="Session role does not have permission to view this page")
  return {"ok":True}

@app.get("/api/driver")
def driver(request: Request):
  # Checks that the user has a session and if their session contains the correct role. Rejects otherwise
  if not request.session:
    raise HTTPException(status_code=401,detail="No session")
  if not request.session.get("role") == "driver":
    raise HTTPException(status_code=403,detail="Session role does not have permission to view this page")
  return {"ok":True}

@app.get("/api/driver/vehicles")
def get_driver_vehicles(request: Request):
  driver(request)
  email = request.session['email']
  query = """
          SELECT vehicle_ID AS id, make, model
          FROM vehicle_Information
          WHERE driver_email_address =?
          ORDER BY make, model, vehicle_ID
          """
  connection = get_db()
  try:
    connection.row_factory = sqlite3.Row
    rows = connection.execute(query, (email,)).fetchall()
    return [dict(row) for row in rows]
  finally:
    connection.close()

@app.get('/api/driver/categories')
def get_ride_categories(request: Request):
  driver(request)
  query = """
          SELECT category_ID AS id, category_name AS name
          FROM categories
          ORDER BY category_name
          """
  connection = get_db()
  try:
    connection.row_factory = sqlite3.Row
    rows = connection.execute(query).fetchall()
    return [dict(row) for row in rows]
  finally:
    connection.close()
@app.get("/api/driver/offerings")
def get_my_offerings(request: Request):
  driver(request)
  email = request.session["email"]
  query = """
          SELECT ride_offering_ID as id, description, fare_rate AS fare, seat_capacity AS seats, availability
          FROM Ride_Offerings
          WHERE driver_email_address = ?
          ORDER BY ride_offering_ID DESC
          """
  connection = get_db()
  try:
    connection.row_factory = sqlite3.Row
    rows = connection.execute(query, (email,)).fetchall()
    return [dict(row) for row in rows]
  finally:
    connection.close()

@app.patch("/api/driver/offerings/{ride_id}/deactivate")
def deactivate_offering(ride_id: str, request: Request):
  driver(request)
  email = request.session["email"]
  query = """
          UPDATE Ride_Offerings
          SET availability = 'Unavailable'
          WHERE ride_offering_ID = ?
            AND driver_email_address = ?
            AND availability = 'Available'
          """

  connection = get_db()
  try:
    with connection:
      result = connection.execute(query,(ride_id, email))

      if result.rowcount ==0:
        raise HTTPException(404, "No active offering found for this driver")
    return {"ok": True}
  finally:
    connection.close()

@app.patch("/api/driver/offerings/{ride_id}")
def edit_offering(ride_id: str, body: EditOfferingBody, request: Request):
  driver(request)
  email = request.session["email"]
  description = body.description.strip()

  if not description:
    raise HTTPException(422, "Enter a ride description")

  status = "Booked" if body.seats == 0 else "Available"

  query = """
          UPDATE Ride_Offerings
          SET description = ?, fare_rate = ?, seat_capacity = ?, availability = ?
          WHERE ride_offering_ID = ?
          AND driver_email_address = ?
          AND availability = 'Available'
          AND seat_capacity = ?
          """

  connection = get_db()

  try:
    with connection:
      result = connection.execute(query, (description, body.fare,body.seats,status, ride_id, email,body.original_seats))
      if result.rowcount == 0:
        raise HTTPException(409, "This offerign changed. Refresh and try again.")
      return {"ok": True}
  finally:
    connection.close()
@app.post("/api/driver/offerings", status_code =201)
def publish_offering(request: Request, body: offeringBody):
  driver(request)
  email = request.session["email"]
  description = body.description.strip()
  vehicleQuery = """
          SELECT 1 FROM vehicle_information
          WHERE vehicle_ID = ? AND driver_email_address = ?
          """
  last_numberQuery = """
          SELECT COALESCE(MAX(CAST(substr(ride_offering_ID, 4) AS INTEGER)), 0)
          FROM Ride_Offerings
          WHERE ride_offering_ID LIKE 'OFR%'
          """
  addNewRideQuery = """
          INSERT INTO Ride_Offerings(ride_offering_ID, driver_email_address, vehicle_ID, category_ID, description,
          availability, fare_rate, seat_capacity)
          VALUES (?,?,?,?,?,'Available',?,?)
          """
  if not description:
    raise HTTPException(422, "Enter a ride description")
  connection = get_db()

  try:
    with connection:
      connection.execute("BEGIN IMMEDIATE")

      vehicle = connection.execute(vehicleQuery, (body.vehicle_id, email)).fetchone()
      if not vehicle:
        raise HTTPException(400, "Choose one of your registered vehicles")

      category = connection.execute("SELECT 1 FROM Categories WHERE category_ID = ?", (body.category_id,),).fetchone()

      if not category:
        raise HTTPException(400, "Choose an existing ride category")

      last_number = connection.execute(last_numberQuery).fetchone()[0]

      ride_id = f"OFR{last_number + 1:03d}"

      connection.execute(addNewRideQuery, (ride_id, email, body.vehicle_id, body.category_id, description, body.fare, body.seats))
      return {"id":ride_id}
  finally:
    connection.close()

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

@app.get("/api/rider/payment-methods")
def get_payment_methods(request: Request):
  rider(request)
  email = request.session["email"]

  query = """
    SELECT
      card_ID AS id,
      card_type AS cardType,
      substr(card_number, -4) AS lastFour
    FROM Payment_Information
    WHERE rider_email_address = ?
    ORDER BY card_ID
  """
  connection = get_db()
  try:
    connection.row_factory = sqlite3.Row
    rows = connection.execute(query, (email,)).fetchall()
    return [dict(row) for row in rows]
  finally:
    connection.close()

@app.get("/api/rider/categories")
def browse_categories(request: Request, parent_id: str | None = None):
  rider(request)
  allQuery = """
            SELECT category_ID AS id, category_name AS name
            FROM categories
            ORDER BY category_name
            """
  childrenQuery = """
                  SELECT subcategory_ID AS id, subcategory_name AS name
                  FROM subCategories
                  WHERE parent_category_ID = ?
                  ORDER BY subcategory_name
                  """
  connection = get_db()

  try:
    connection.row_factory = sqlite3.Row

    if parent_id is None:
      rows = connection.execute(allQuery).fetchall()
    else:
      rows = connection.execute(childrenQuery,(parent_id,)).fetchall()
    return [dict(row) for row in rows]
  finally:
    connection.close()

@app.get("/api/rides/search")
def search_rides(request: Request, keyword: str='', min_fare: float=0,max_fare: float | None = None, category_id: str | None = None):
  rider(request)
  
  query = """
    SELECT
      r.seat_capacity AS seats,
      d.rating AS driverRating,
      r.ride_offering_ID AS id,
      r.description,
      r.Fare_rate AS fareRate,
      r.availability,
      v.make || ' ' || v.model AS vehicle,
      c.category_name,
      u.first_name || ' ' || u.last_name AS driver
    FROM Ride_Offerings AS r
    JOIN Driver AS d ON r.driver_email_address = d.driver_email_address
    JOIN Vehicle_information AS v ON r.vehicle_ID = v.vehicle_ID
    JOIN Categories AS c ON r.category_ID = c.category_ID
    JOIN user AS u ON r.driver_email_address = u.email_address
    WHERE r.availability = 'Available'
      AND r.seat_capacity > 0
      AND (:category_id IS NULL OR r.category_ID = :category_id)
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
    "category_id": category_id,
    }
  connection = get_db()
  try:
    connection.row_factory = sqlite3.Row
    rows = connection.execute(query,filters).fetchall()
    return [dict(row) for row in rows]
  finally:
    connection.close()

@app.post("/api/rides/book", status_code = 201)
def book_ride(request: Request, body: BookingBody):
  rider(request)
  email = request.session['email']
  cardQuery = """
            SELECT 1
            FROM Payment_Information
            WHERE card_ID = ? AND rider_email_address = ?
            """
  rideQuery = """
            SELECT  r.driver_email_address, r.seat_capacity, CAST(ROUND(r.fare_rate * 100) AS INTEGER) AS fare_cents
            FROM Ride_Offerings AS r
            JOIN Driver AS d ON r.driver_email_address = d.driver_email_address
            WHERE r.ride_offering_ID = ?
            AND r.availability = 'Available'
            AND r.seat_capacity >= ?
            """
  lastNumberQuery = """
          SELECT COALESCE(MAX(CAST(substr(ride_request_ID, 4) AS INTEGER)), 0)
          FROM Ride_Requests
          WHERE ride_request_ID LIKE 'REQ%'
          """
  addRequestQuery = """
            INSERT INTO Ride_Requests (ride_request_ID, rider_email_address, ride_offering_ID,date, number_seats, status, total_price)
            VALUES (?, ?, ?, CURRENT_TIMESTAMP, ?, 'Accepted', ?)
            """
  updateSeatsQuery = """
            UPDATE Ride_Offerings
            SET seat_capacity = ?, availability = ?
            WHERE ride_offering_ID = ?
            """
  updateBalanceQuery = """
            UPDATE Driver
            SET balance_cents = balance_cents + ?
            WHERE driver_email_address = ?
            """
  connection = get_db()

  try:
    with connection:
      connection.execute("BEGIN IMMEDIATE")
  
      card = connection.execute(cardQuery, (body.card_id, email)).fetchone()

      if card is None:
        raise HTTPException(400, "Choose one of your saved cards.")

      ride = connection.execute(rideQuery, (body.ride_id, body.seats)).fetchone()
      if ride is None:
        raise HTTPException(409, "Those seats are no longer available.")

      driver_email, available_seats, fare_cents = ride
      total_cents = fare_cents * body.seats
      seats_left = available_seats - body.seats
      availability = "Booked" if seats_left == 0 else "Available"

      last_number = connection.execute(lastNumberQuery).fetchone()[0]
      request_id = f"REQ{last_number + 1:03d}"

      connection.execute(addRequestQuery, (
        request_id, email, body.ride_id, body.seats, total_cents / 100
      ))
      connection.execute(updateSeatsQuery, (seats_left, availability, body.ride_id))
      connection.execute(updateBalanceQuery, (total_cents, driver_email))

    return {"id": request_id, "total_cents": total_cents}
  finally:
    connection.close()